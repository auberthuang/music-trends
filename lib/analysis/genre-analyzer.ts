import fs from 'fs/promises';
import path from 'path';
import { EnrichedTrack } from '../types';

export interface GenreStat {
  genre: string;
  count: number;
  momentum: number; // positive = rising, negative = falling
}

/**
 * Aggregate genre counts from enriched tracks.
 * Each track contributes its genres (from Spotify artist data).
 */
export function computeGenreStats(
  currentTracks: EnrichedTrack[],
  previousTracks: EnrichedTrack[] = []
): GenreStat[] {
  const countGenres = (tracks: EnrichedTrack[]): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const track of tracks) {
      for (const genre of track.genres ?? []) {
        counts.set(genre, (counts.get(genre) ?? 0) + 1);
      }
    }
    return counts;
  };

  const current = countGenres(currentTracks);
  const previous = countGenres(previousTracks);

  const stats: GenreStat[] = [];
  for (const [genre, count] of current.entries()) {
    const prevCount = previous.get(genre) ?? 0;
    stats.push({
      genre,
      count,
      momentum: count - prevCount,
    });
  }

  // Sort by count desc, then by momentum desc for ties
  stats.sort((a, b) => b.count - a.count || b.momentum - a.momentum);

  return stats;
}

/** Load last week's processed data to compare genre momentum */
export async function loadPreviousWeekTracks(): Promise<EnrichedTrack[]> {
  const processedDir = path.join(process.cwd(), 'data', 'processed');
  try {
    const files = await fs.readdir(processedDir);
    const weeklyFiles = files
      .filter((f) => f.startsWith('weekly-') && f.endsWith('.json'))
      .sort()
      .reverse();

    // Skip the current week file (most recent), load the one before
    const previous = weeklyFiles[1] ?? weeklyFiles[0];
    if (!previous) return [];

    const data = JSON.parse(await fs.readFile(path.join(processedDir, previous), 'utf-8'));
    return data.topCrossPlatformTracks ?? [];
  } catch {
    return [];
  }
}
