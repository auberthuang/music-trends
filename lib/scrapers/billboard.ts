import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs/promises';
import path from 'path';
import { ChartEntry } from '../types';

const BILLBOARD_URL = 'https://www.billboard.com/charts/hot-100/';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(url: string, retries = MAX_RETRIES): Promise<string> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await axios.get<string>(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Cache-Control': 'no-cache',
        },
        timeout: 30_000,
      });
      return res.data;
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`[Billboard] Attempt ${attempt} failed, retrying in ${RETRY_DELAY_MS}ms...`);
      await sleep(RETRY_DELAY_MS * attempt);
    }
  }
  throw new Error('fetchWithRetry: exhausted retries');
}

function parseBillboard(html: string, collectedAt: string): ChartEntry[] {
  const $ = cheerio.load(html);
  const entries: ChartEntry[] = [];

  // Billboard uses li.o-chart-results-list__item for each chart row
  // Rank is in the first child span, title in h3, artist in the next span
  $('li.o-chart-results-list__item').each((_i, el) => {
    const rankText = $(el)
      .find('.c-label.a-font-primary-bold-l')
      .first()
      .text()
      .trim();
    const rank = parseInt(rankText, 10);
    if (!rank || isNaN(rank)) return;

    const title = $(el)
      .find('h3.c-title')
      .first()
      .text()
      .trim();

    const artist = $(el)
      .find('span.c-label.a-no-trucate')
      .first()
      .text()
      .trim();

    if (!title || !artist) return;

    // Previous rank and weeks on chart appear as small labels in the row
    const labels = $(el)
      .find('span.c-label.a-font-primary-m')
      .map((_j, span) => $(span).text().trim())
      .get();

    const previousRank = labels[0] ? parseInt(labels[0], 10) : undefined;
    const weeksOnChart = labels[1] ? parseInt(labels[1], 10) : undefined;

    entries.push({
      rank,
      title,
      artist,
      previousRank: isNaN(previousRank!) ? undefined : previousRank,
      weeksOnChart: isNaN(weeksOnChart!) ? undefined : weeksOnChart,
      source: 'billboard',
      collectedAt,
    });
  });

  // Fallback parser for alternate Billboard HTML structure
  if (entries.length < 10) {
    entries.length = 0;
    $('[class*="chart-results-list"]').find('[class*="chart-element"]').each((_i, el) => {
      const rankText = $(el).find('[class*="chart-element__rank__number"]').text().trim();
      const rank = parseInt(rankText, 10);
      if (!rank || isNaN(rank)) return;

      const title = $(el).find('[class*="chart-element__information__song"]').text().trim();
      const artist = $(el).find('[class*="chart-element__information__artist"]').text().trim();
      if (!title || !artist) return;

      entries.push({ rank, title, artist, source: 'billboard', collectedAt });
    });
  }

  return entries.sort((a, b) => a.rank - b.rank);
}

function cacheFilePath(date: string): string {
  return path.join(process.cwd(), 'data', 'raw', `billboard-${date}.json`);
}

export async function scrapeBillboard(): Promise<ChartEntry[]> {
  const collectedAt = new Date().toISOString();
  const date = collectedAt.split('T')[0];
  const cachePath = cacheFilePath(date);

  // Return cached data if already collected today
  try {
    const cached = await fs.readFile(cachePath, 'utf-8');
    const data = JSON.parse(cached) as ChartEntry[];
    if (data.length > 0) {
      console.log(`[Billboard] Using cached data (${data.length} entries)`);
      return data;
    }
  } catch {
    // No cache — proceed to scrape
  }

  let entries: ChartEntry[] = [];
  try {
    console.log('[Billboard] Scraping Hot 100...');
    const html = await fetchWithRetry(BILLBOARD_URL);
    entries = parseBillboard(html, collectedAt);
    console.log(`[Billboard] Scraped ${entries.length} entries`);
  } catch (err) {
    console.error('[Billboard] Scrape failed:', err);

    // Fallback: load most recent cached file
    const rawDir = path.join(process.cwd(), 'data', 'raw');
    try {
      const files = await fs.readdir(rawDir);
      const billboardFiles = files
        .filter((f) => f.startsWith('billboard-') && f.endsWith('.json'))
        .sort()
        .reverse();

      if (billboardFiles.length > 0) {
        const fallback = await fs.readFile(path.join(rawDir, billboardFiles[0]), 'utf-8');
        entries = JSON.parse(fallback) as ChartEntry[];
        console.log(`[Billboard] Using fallback cache: ${billboardFiles[0]} (${entries.length} entries)`);
        return entries;
      }
    } catch {
      // No fallback available
    }

    throw err;
  }

  // Save to cache
  await fs.mkdir(path.dirname(cachePath), { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(entries, null, 2));

  return entries;
}
