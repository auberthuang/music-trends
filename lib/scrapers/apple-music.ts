import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { ChartEntry } from '../types';

// Apple Music public RSS feed — no auth required
const APPLE_RSS_URL =
  'https://rss.applemarkets.com/us/music/most-played/50/music.json';

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1500;

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

interface AppleRSSResult {
  id: string;
  name: string;
  artistName: string;
  genres?: Array<{ name: string }>;
  url?: string;
}

interface AppleRSSResponse {
  feed: {
    results: AppleRSSResult[];
  };
}

export async function scrapeAppleMusic(): Promise<ChartEntry[]> {
  const collectedAt = new Date().toISOString();
  const date = collectedAt.split('T')[0];
  const cachePath = path.join(process.cwd(), 'data', 'raw', `apple-${date}.json`);

  // Return cached data if already collected today
  try {
    const cached = await fs.readFile(cachePath, 'utf-8');
    const data = JSON.parse(cached) as ChartEntry[];
    if (data.length > 0) {
      console.log(`[Apple Music] Using cached data (${data.length} entries)`);
      return data;
    }
  } catch {
    // No cache
  }

  let entries: ChartEntry[] = [];

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      console.log('[Apple Music] Fetching most-played RSS feed...');
      const res = await axios.get<AppleRSSResponse>(APPLE_RSS_URL, {
        timeout: 15_000,
        headers: { Accept: 'application/json' },
      });

      const results = res.data?.feed?.results ?? [];
      entries = results.map((item, idx) => ({
        rank: idx + 1,
        title: item.name,
        artist: item.artistName,
        source: 'apple' as const,
        collectedAt,
      }));

      console.log(`[Apple Music] Fetched ${entries.length} entries`);
      break;
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        console.error('[Apple Music] All retries failed:', err);

        // Fallback: load most recent cached file
        const rawDir = path.join(process.cwd(), 'data', 'raw');
        try {
          const files = await fs.readdir(rawDir);
          const appleFiles = files
            .filter((f) => f.startsWith('apple-') && f.endsWith('.json'))
            .sort()
            .reverse();

          if (appleFiles.length > 0) {
            const fallback = await fs.readFile(path.join(rawDir, appleFiles[0]), 'utf-8');
            entries = JSON.parse(fallback) as ChartEntry[];
            console.log(
              `[Apple Music] Using fallback cache: ${appleFiles[0]} (${entries.length} entries)`
            );
            return entries;
          }
        } catch {
          // No fallback available
        }

        throw err;
      }
      console.warn(
        `[Apple Music] Attempt ${attempt} failed, retrying in ${RETRY_DELAY_MS * attempt}ms...`
      );
      await sleep(RETRY_DELAY_MS * attempt);
    }
  }

  // Save to cache
  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(entries, null, 2));

  return entries;
}
