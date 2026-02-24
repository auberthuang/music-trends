export interface ChartEntry {
  rank: number;
  title: string;
  artist: string;
  previousRank?: number;
  weeksOnChart?: number;
  source: 'billboard' | 'spotify' | 'apple';
  collectedAt: string;
}

export interface EnrichedTrack {
  rank: number;
  title: string;
  artist: string;
  previousRank?: number;
  weeksOnChart?: number;
  source: 'billboard' | 'spotify' | 'apple';
  collectedAt: string;
  genres?: string[];
  bpm?: number;
  energy?: number;
  danceability?: number;
  valence?: number;
  popularity?: number;
  spotifyId?: string;
  isNewEntry: boolean;
  crossPlatformRank?: { billboard?: number; spotify?: number; apple?: number };
  momentumScore?: number;
}

export interface ARRecommendation {
  type: 'emerging_artist' | 'genre_trend' | 'cross_platform_hit' | 'sound_pattern';
  title: string;
  summary: string;
  evidence: string[];
  urgency: 'high' | 'medium' | 'low';
  artists: string[];
  tracks?: string[];
}

export interface WeeklyReport {
  weekOf: string;
  generatedAt: string;
  topCrossPlatformTracks: EnrichedTrack[];
  emergingArtists: EnrichedTrack[];
  trendingGenres: { genre: string; count: number; momentum: number }[];
  recommendations: ARRecommendation[];
  rawStats: {
    billboardCount: number;
    spotifyCount: number;
    appleCount: number;
    crossPlatformCount: number;
  };
}

export interface SpotifyAudioFeatures {
  id: string;
  tempo: number;
  energy: number;
  danceability: number;
  valence: number;
  key: number;
  mode: number;
  loudness: number;
}

export interface SpotifyTrack {
  id: string;
  name: string;
  artists: Array<{ id: string; name: string }>;
  popularity: number;
  album: { name: string };
}

export interface SpotifyArtist {
  id: string;
  name: string;
  genres: string[];
  popularity: number;
}
