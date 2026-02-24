#!/usr/bin/env tsx
/**
 * Standalone analysis script.
 * Usage: npm run analyze
 * Run after: npm run collect
 */
import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { ChartEntry, EnrichedTrack, WeeklyReport } from '../lib/types';
import { mergeCrossPlatform, platformCount } from '../lib/analysis/cross-platform';
import { markNewEntries, scoreMomentum, getEmergingArtists } from '../lib/analysis/momentum-analyzer';
import { computeGenreStats, loadPreviousWeekTracks } from '../lib/analysis/genre-analyzer';
import { generateRecommendations } from '../lib/analysis/recommendation-engine';
import { enrichTracks } from '../lib/scrapers/spotify';

async function loadLatestRaw(source: string): Promise<ChartEntry[]> {
  const rawDir = path.join(process.cwd(), 'data', 'raw');
  try {
    const files = await fs.readdir(rawDir);
    const matching = files
      .filter((f) => f.startsWith(`${source}-`) && f.endsWith('.json'))
      .sort()
      .reverse();
    if (matching.length === 0) return [];
    const content = await fs.readFile(path.join(rawDir, matching[0]), 'utf-8');
    return JSON.parse(content) as ChartEntry[];
  } catch {
    return [];
  }
}

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

async function main() {
  console.log('=== Music Trends Analysis Pipeline ===');
  console.log(`Started: ${new Date().toISOString()}\n`);

  // Load raw data
  const [billboard, spotify, apple] = await Promise.all([
    loadLatestRaw('billboard'),
    loadLatestRaw('spotify'),
    loadLatestRaw('apple'),
  ]);

  console.log(`Loaded raw data: Billboard=${billboard.length}, Spotify=${spotify.length}, Apple=${apple.length}`);

  if (billboard.length === 0 && spotify.length === 0 && apple.length === 0) {
    console.error('No raw data found. Run `npm run collect` first.');
    process.exit(1);
  }

  // Merge cross-platform
  const allEntries = [...billboard, ...spotify, ...apple];
  let merged = mergeCrossPlatform(allEntries);
  console.log(`Cross-platform merge: ${merged.length} unique tracks`);

  // Previous week comparison
  const previousTracks = await loadPreviousWeekTracks();
  merged = markNewEntries(merged, previousTracks);
  const newCount = merged.filter((t) => t.isNewEntry).length;
  console.log(`New entries: ${newCount}`);

  // Enrich with Spotify data
  if (process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET) {
    console.log('Enriching with Spotify audio features + genres...');
    merged = await enrichTracks(merged);
  } else {
    console.warn('⚠ SPOTIFY_CLIENT_ID/SECRET not set — skipping enrichment');
  }

  // Score momentum
  merged = scoreMomentum(merged);

  // Genre stats
  const genreStats = computeGenreStats(merged, previousTracks);
  console.log(`Top genres: ${genreStats.slice(0, 5).map((g) => g.genre).join(', ')}`);

  // Emerging artists
  const emergingArtists = getEmergingArtists(merged);

  // Top cross-platform
  const topCrossPlatformTracks = merged
    .filter((t) => platformCount(t) >= 2)
    .sort((a: EnrichedTrack, b: EnrichedTrack) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
    .slice(0, 20);

  // Recommendations
  const recommendations = generateRecommendations(merged, genreStats);
  console.log(`Generated ${recommendations.length} A&R recommendations`);

  // Build report
  const weekOf = getMonday(new Date()).toISOString().split('T')[0];
  const report: WeeklyReport = {
    weekOf,
    generatedAt: new Date().toISOString(),
    topCrossPlatformTracks,
    emergingArtists,
    trendingGenres: genreStats.slice(0, 15),
    recommendations,
    rawStats: {
      billboardCount: billboard.length,
      spotifyCount: spotify.length,
      appleCount: apple.length,
      crossPlatformCount: merged.filter((t) => platformCount(t) >= 2).length,
    },
  };

  // Save
  const processedDir = path.join(process.cwd(), 'data', 'processed');
  await fs.mkdir(processedDir, { recursive: true });
  const reportPath = path.join(processedDir, `weekly-${weekOf}.json`);
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

  console.log(`\nReport saved: ${reportPath}`);
  console.log(`Cross-platform tracks: ${report.rawStats.crossPlatformCount}`);
  console.log(`Emerging artists: ${emergingArtists.length}`);
  console.log(`Finished: ${new Date().toISOString()}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
