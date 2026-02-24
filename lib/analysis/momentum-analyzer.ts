import { EnrichedTrack } from '../types';
import { platformCount } from './cross-platform';
import { normalize } from './cross-platform';

/**
 * Determine which tracks are new entries (not seen in last week's data).
 */
export function markNewEntries(
  currentTracks: EnrichedTrack[],
  previousTracks: EnrichedTrack[]
): EnrichedTrack[] {
  const prevTitles = new Set(previousTracks.map((t) => normalize(t.title)));
  return currentTracks.map((track) => ({
    ...track,
    isNewEntry: !prevTitles.has(normalize(track.title)),
  }));
}

/**
 * Momentum score formula:
 *   score = (previousRank - currentRank) * 2      (chart climb)
 *         + (platformCount - 1) * 10               (cross-platform bonus)
 *         + (isNewEntry ? 15 : 0)                  (new entry boost)
 *
 * Then normalized to 0–100 across the full set.
 */
function rawMomentum(track: EnrichedTrack): number {
  const climbScore = track.previousRank
    ? (track.previousRank - track.rank) * 2
    : 0;
  const platformBonus = (platformCount(track) - 1) * 10;
  const newEntryBonus = track.isNewEntry ? 15 : 0;
  return climbScore + platformBonus + newEntryBonus;
}

export function scoreMomentum(tracks: EnrichedTrack[]): EnrichedTrack[] {
  const scores = tracks.map(rawMomentum);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const range = max - min || 1;

  return tracks.map((track, i) => ({
    ...track,
    momentumScore: Math.round(((scores[i] - min) / range) * 100),
  }));
}

/** Return the top N most emerging artists based on momentum + isNewEntry */
export function getEmergingArtists(tracks: EnrichedTrack[], topN = 10): EnrichedTrack[] {
  return tracks
    .filter((t) => t.isNewEntry && platformCount(t) >= 2)
    .sort((a, b) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
    .slice(0, topN);
}
