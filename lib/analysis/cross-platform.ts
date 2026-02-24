import { ChartEntry, EnrichedTrack } from '../types';

/**
 * Normalize a string for fuzzy comparison:
 * - lowercase
 * - strip featured artists (feat., ft., with, &, x)
 * - remove punctuation
 * - collapse whitespace
 */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(feat\..*?\)/gi, '')
    .replace(/feat\..*/gi, '')
    .replace(/\bft\..*/gi, '')
    .replace(/\bwith\b.*/gi, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Simple Levenshtein distance for short strings */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}

function firstWord(s: string): string {
  return s.split(' ')[0] ?? '';
}

/**
 * Returns true if two entries refer to the same track across platforms.
 * Criteria:
 *   1. Exact normalized title + normalized artist first word match, OR
 *   2. Levenshtein distance ≤ 2 on title AND artist first words match
 */
function isSameTrack(a: ChartEntry, b: ChartEntry): boolean {
  const titleA = normalize(a.title);
  const titleB = normalize(b.title);
  const artistA = normalize(a.artist);
  const artistB = normalize(b.artist);

  const exactMatch = titleA === titleB && firstWord(artistA) === firstWord(artistB);
  if (exactMatch) return true;

  const titleDist = levenshtein(titleA, titleB);
  const artistMatch = firstWord(artistA) === firstWord(artistB);

  return titleDist <= 2 && artistMatch;
}

/**
 * Merge chart entries from multiple sources into enriched tracks with
 * crossPlatformRank populated.
 */
export function mergeCrossPlatform(allEntries: ChartEntry[]): EnrichedTrack[] {
  const merged: EnrichedTrack[] = [];

  for (const entry of allEntries) {
    const existing = merged.find((m) => isSameTrack(m, entry));

    if (existing) {
      // Add this source's rank to the cross-platform map
      existing.crossPlatformRank = existing.crossPlatformRank ?? {};
      existing.crossPlatformRank[entry.source] = entry.rank;

      // Use the lowest (best) rank as the canonical rank
      if (entry.rank < existing.rank) {
        existing.rank = entry.rank;
        existing.previousRank = entry.previousRank ?? existing.previousRank;
        existing.weeksOnChart = entry.weeksOnChart ?? existing.weeksOnChart;
      }

      // Merge spotifyId if this entry has one
      if (entry.source === 'spotify' && (entry as EnrichedTrack & { spotifyId?: string }).spotifyId) {
        (existing as EnrichedTrack).spotifyId = (entry as EnrichedTrack & { spotifyId?: string }).spotifyId;
      }
    } else {
      const enriched: EnrichedTrack = {
        ...entry,
        isNewEntry: false, // determined later by momentum-analyzer
        crossPlatformRank: { [entry.source]: entry.rank },
      };

      // Preserve spotifyId from Spotify entries
      const withId = entry as ChartEntry & { spotifyId?: string; popularity?: number };
      if (withId.spotifyId) (enriched as EnrichedTrack).spotifyId = withId.spotifyId;
      if (withId.popularity) (enriched as EnrichedTrack).popularity = withId.popularity;

      merged.push(enriched);
    }
  }

  return merged;
}

/** Count how many platforms a track appears on */
export function platformCount(track: EnrichedTrack): number {
  return Object.keys(track.crossPlatformRank ?? {}).length;
}
