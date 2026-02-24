import { EnrichedTrack, ARRecommendation } from '../types';
import { GenreStat } from './genre-analyzer';
import { platformCount } from './cross-platform';

interface AudioBand {
  bpmBand: string;   // 'slow' | 'mid' | 'fast'
  energyBand: string; // 'low' | 'mid' | 'high'
}

function audioBand(track: EnrichedTrack): AudioBand | null {
  if (track.bpm === undefined || track.energy === undefined) return null;
  const bpmBand = track.bpm < 90 ? 'slow' : track.bpm <= 130 ? 'mid' : 'fast';
  const energyBand = track.energy < 0.4 ? 'low' : track.energy <= 0.7 ? 'mid' : 'high';
  return { bpmBand, energyBand };
}

function bandKey(band: AudioBand): string {
  return `${band.bpmBand}-${band.energyBand}`;
}

export function generateRecommendations(
  tracks: EnrichedTrack[],
  genreStats: GenreStat[]
): ARRecommendation[] {
  const recommendations: ARRecommendation[] = [];

  // ── 1. Emerging Artists ──────────────────────────────────────────────────
  const emerging = tracks
    .filter((t) => t.isNewEntry && platformCount(t) >= 2)
    .sort((a, b) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
    .slice(0, 5);

  if (emerging.length > 0) {
    recommendations.push({
      type: 'emerging_artist',
      title: `${emerging.length} Emerging Artist${emerging.length > 1 ? 's' : ''} Breaking Across Platforms`,
      summary: `New chart entrants charting on 2+ platforms simultaneously — prime A&R signing targets before major label attention.`,
      evidence: emerging.map(
        (t) =>
          `"${t.title}" by ${t.artist} — new entry on ${Object.keys(t.crossPlatformRank ?? {}).join(', ')} (momentum: ${t.momentumScore ?? 0})`
      ),
      urgency: 'high',
      artists: emerging.map((t) => t.artist),
      tracks: emerging.map((t) => t.title),
    });
  }

  // ── 2. Genre Trends ──────────────────────────────────────────────────────
  const trendingGenres = genreStats
    .filter((g) => g.count >= 5 && g.momentum >= 0)
    .slice(0, 3);

  for (const genre of trendingGenres) {
    const genreTracks = tracks
      .filter((t) => t.genres?.includes(genre.genre))
      .slice(0, 5);

    const urgency: ARRecommendation['urgency'] =
      genre.momentum > 3 ? 'high' : genre.momentum > 0 ? 'medium' : 'low';

    recommendations.push({
      type: 'genre_trend',
      title: `${capitalize(genre.genre)} is ${genre.momentum > 0 ? 'Rising' : 'Sustained'} — ${genre.count} Tracks Charting`,
      summary: `${capitalize(genre.genre)} appears in ${genre.count} top-50 tracks across platforms${genre.momentum > 0 ? `, up ${genre.momentum} from last week` : ''}.`,
      evidence: [
        `${genre.count} tracks charting with "${genre.genre}" genre tag`,
        ...genreTracks.map((t) => `"${t.title}" by ${t.artist} (rank #${t.rank})`),
      ],
      urgency,
      artists: genreTracks.map((t) => t.artist),
      tracks: genreTracks.map((t) => t.title),
    });
  }

  // ── 3. Cross-Platform Hits ───────────────────────────────────────────────
  const crossPlatformHits = tracks
    .filter((t) => platformCount(t) >= 2 && t.rank <= 20)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5);

  if (crossPlatformHits.length > 0) {
    recommendations.push({
      type: 'cross_platform_hit',
      title: `${crossPlatformHits.length} Cross-Platform Hits in Top 20`,
      summary: `Tracks charting in the top 20 on multiple platforms simultaneously signal dominant cultural moments. Sync licensing opportunity.`,
      evidence: crossPlatformHits.map((t) => {
        const platforms = Object.entries(t.crossPlatformRank ?? {})
          .map(([src, rank]) => `${src} #${rank}`)
          .join(', ');
        return `"${t.title}" by ${t.artist} — ${platforms}`;
      }),
      urgency: 'high',
      artists: crossPlatformHits.map((t) => t.artist),
      tracks: crossPlatformHits.map((t) => t.title),
    });
  }

  // ── 4. Sound Pattern Clusters ────────────────────────────────────────────
  // Group tracks by BPM+energy band, find clusters with 3+ trending tracks
  const bandGroups = new Map<string, EnrichedTrack[]>();
  for (const track of tracks) {
    const band = audioBand(track);
    if (!band) continue;
    const key = bandKey(band);
    const group = bandGroups.get(key) ?? [];
    group.push(track);
    bandGroups.set(key, group);
  }

  let bestCluster: { key: string; tracks: EnrichedTrack[] } | null = null;
  for (const [key, group] of bandGroups.entries()) {
    const trending = group.filter((t) => (t.momentumScore ?? 0) >= 50);
    if (trending.length >= 3 && (!bestCluster || trending.length > bestCluster.tracks.length)) {
      bestCluster = { key, tracks: trending };
    }
  }

  if (bestCluster) {
    const [bpmBand, energyBand] = bestCluster.key.split('-');
    const sample = bestCluster.tracks.slice(0, 3);
    const avgBpm =
      sample.reduce((s, t) => s + (t.bpm ?? 0), 0) / sample.filter((t) => t.bpm).length;

    recommendations.push({
      type: 'sound_pattern',
      title: `${capitalize(energyBand)}-Energy ${capitalize(bpmBand)}-Tempo Sound is Dominating Charts`,
      summary: `${bestCluster.tracks.length} trending tracks share a ${bpmBand} BPM (~${Math.round(avgBpm)} BPM) + ${energyBand} energy profile. This sound cluster represents a production opportunity.`,
      evidence: [
        `${bestCluster.tracks.length} tracks in the "${bestCluster.key}" audio profile`,
        ...sample.map(
          (t) => `"${t.title}" — ${t.bpm} BPM, energy ${t.energy?.toFixed(2)}, dance ${t.danceability?.toFixed(2)}`
        ),
      ],
      urgency: 'medium',
      artists: sample.map((t) => t.artist),
      tracks: sample.map((t) => t.title),
    });
  }

  return recommendations;
}

function capitalize(s: string): string {
  return s
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
