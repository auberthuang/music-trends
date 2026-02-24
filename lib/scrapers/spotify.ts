import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { getSpotifyToken } from '../spotify-auth';
import { ChartEntry, EnrichedTrack, SpotifyAudioFeatures, SpotifyArtist, SpotifyTrack } from '../types';

// Global Top 50 playlist — public, no user auth needed
const GLOBAL_TOP_50_PLAYLIST_ID = '37i9dQZEVXbMDoHDwVN2tF';
const SPOTIFY_API = 'https://api.spotify.com/v1';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1500;

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function spotifyGet<T>(endpoint: string, retries = MAX_RETRIES): Promise<T> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const token = await getSpotifyToken();
      const res = await axios.get<T>(`${SPOTIFY_API}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15_000,
      });
      return res.data;
    } catch (err: unknown) {
      const status = axios.isAxiosError(err) ? err.response?.status : null;

      // 429 = rate limited — respect Retry-After header
      if (status === 429 && axios.isAxiosError(err)) {
        const retryAfter = parseInt(err.response?.headers['retry-after'] ?? '3', 10);
        console.warn(`[Spotify] Rate limited. Waiting ${retryAfter}s...`);
        await sleep(retryAfter * 1000);
        continue;
      }

      if (attempt === retries) throw err;
      console.warn(`[Spotify] Attempt ${attempt} failed (${status}), retrying...`);
      await sleep(RETRY_DELAY_MS * attempt);
    }
  }
  throw new Error('spotifyGet: exhausted retries');
}

export async function fetchSpotifyTop50(): Promise<ChartEntry[]> {
  const collectedAt = new Date().toISOString();
  const date = collectedAt.split('T')[0];
  const cachePath = path.join(process.cwd(), 'data', 'raw', `spotify-${date}.json`);

  try {
    const cached = await fs.readFile(cachePath, 'utf-8');
    const data = JSON.parse(cached) as ChartEntry[];
    if (data.length > 0) {
      console.log(`[Spotify] Using cached chart data (${data.length} entries)`);
      return data;
    }
  } catch {
    // No cache
  }

  console.log('[Spotify] Fetching Global Top 50 playlist...');

  // Fetch up to 50 tracks from the playlist
  const res = await spotifyGet<{
    items: Array<{
      track: SpotifyTrack;
      added_at: string;
    }>;
  }>(`/playlists/${GLOBAL_TOP_50_PLAYLIST_ID}/tracks?limit=50&fields=items(track(id,name,artists,popularity,album))`);

  const entries: ChartEntry[] = res.items
    .filter((item) => item.track)
    .map((item, idx) => ({
      rank: idx + 1,
      title: item.track.name,
      artist: item.track.artists.map((a) => a.name).join(', '),
      source: 'spotify' as const,
      collectedAt,
      // Store spotifyId in a temporary field — will be used in enrichment
    }));

  // Save spotifyIds alongside — we embed them in a parallel enriched cache
  const withIds = res.items
    .filter((item) => item.track)
    .map((item, idx) => ({
      rank: idx + 1,
      title: item.track.name,
      artist: item.track.artists.map((a) => a.name).join(', '),
      source: 'spotify' as const,
      collectedAt,
      spotifyId: item.track.id,
      popularity: item.track.popularity,
    }));

  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(withIds, null, 2));

  console.log(`[Spotify] Fetched ${entries.length} tracks`);
  return withIds;
}

export async function fetchAudioFeatures(
  spotifyIds: string[]
): Promise<Map<string, SpotifyAudioFeatures>> {
  const result = new Map<string, SpotifyAudioFeatures>();
  if (spotifyIds.length === 0) return result;

  // Batch in chunks of 100 (API limit)
  const chunks: string[][] = [];
  for (let i = 0; i < spotifyIds.length; i += 100) {
    chunks.push(spotifyIds.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    const ids = chunk.join(',');
    try {
      const res = await spotifyGet<{ audio_features: (SpotifyAudioFeatures | null)[] }>(
        `/audio-features?ids=${ids}`
      );
      for (const feat of res.audio_features) {
        if (feat) result.set(feat.id, feat);
      }
    } catch (err) {
      console.warn('[Spotify] audio-features batch failed:', err);
    }
    await sleep(100); // Small buffer between batches
  }

  return result;
}

export async function fetchArtistGenres(
  artistIds: string[]
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  if (artistIds.length === 0) return result;

  // Batch in chunks of 50 (API limit for /artists)
  const chunks: string[][] = [];
  for (let i = 0; i < artistIds.length; i += 50) {
    chunks.push(artistIds.slice(i, i + 50));
  }

  for (const chunk of chunks) {
    const ids = chunk.join(',');
    try {
      const res = await spotifyGet<{ artists: SpotifyArtist[] }>(`/artists?ids=${ids}`);
      for (const artist of res.artists) {
        if (artist) result.set(artist.id, artist.genres);
      }
    } catch (err) {
      console.warn('[Spotify] artist genres batch failed:', err);
    }
    await sleep(100);
  }

  return result;
}

/** Search Spotify for a track by title + artist, returning best match ID */
export async function searchTrack(
  title: string,
  artist: string
): Promise<{ id: string; artistIds: string[] } | null> {
  const q = encodeURIComponent(`track:${title} artist:${artist}`);
  try {
    const res = await spotifyGet<{
      tracks: { items: Array<{ id: string; artists: Array<{ id: string; name: string }> }> };
    }>(`/search?q=${q}&type=track&limit=1`);

    const track = res.tracks.items[0];
    if (!track) return null;
    return { id: track.id, artistIds: track.artists.map((a) => a.id) };
  } catch {
    return null;
  }
}

export async function enrichTracks(
  tracks: Array<EnrichedTrack>
): Promise<EnrichedTrack[]> {
  // Collect all spotifyIds and search for those without one
  const needsSearch = tracks.filter((t) => !t.spotifyId);
  const artistIdMap = new Map<string, string>(); // spotifyId → primary artistId

  console.log(`[Spotify] Searching for ${needsSearch.length} tracks without Spotify IDs...`);
  for (const track of needsSearch) {
    const result = await searchTrack(track.title, track.artist);
    if (result) {
      track.spotifyId = result.id;
      artistIdMap.set(result.id, result.artistIds[0]);
    }
    await sleep(50);
  }

  const spotifyIds = tracks.map((t) => t.spotifyId).filter(Boolean) as string[];

  // Fetch audio features
  const features = await fetchAudioFeatures(spotifyIds);

  // Collect artist IDs for genre fetch
  const uniqueArtistIds = Array.from(artistIdMap.values());

  // Also extract artist IDs from existing spotify entries
  const genreMap = await fetchArtistGenres(uniqueArtistIds);

  // Apply enrichment
  return tracks.map((track) => {
    if (track.spotifyId) {
      const feat = features.get(track.spotifyId);
      if (feat) {
        track.bpm = Math.round(feat.tempo);
        track.energy = feat.energy;
        track.danceability = feat.danceability;
        track.valence = feat.valence;
      }

      const artistId = artistIdMap.get(track.spotifyId);
      if (artistId) {
        track.genres = genreMap.get(artistId) ?? [];
      }
    }
    return track;
  });
}
