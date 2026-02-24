import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { ChartEntry, EnrichedTrack, WeeklyReport } from '@/lib/types';
import { mergeCrossPlatform, platformCount } from '@/lib/analysis/cross-platform';
import { markNewEntries, scoreMomentum, getEmergingArtists } from '@/lib/analysis/momentum-analyzer';
import { computeGenreStats, loadPreviousWeekTracks } from '@/lib/analysis/genre-analyzer';
import { generateRecommendations } from '@/lib/analysis/recommendation-engine';
import { enrichTracks } from '@/lib/scrapers/spotify';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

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

export async function POST() {
  try {
    // Load latest raw data for each source
    const [billboard, spotify, apple] = await Promise.all([
      loadLatestRaw('billboard'),
      loadLatestRaw('spotify'),
      loadLatestRaw('apple'),
    ]);

    if (billboard.length === 0 && spotify.length === 0 && apple.length === 0) {
      return NextResponse.json(
        { error: 'No raw data found. Run /api/collect first.' },
        { status: 400 }
      );
    }

    // Merge all entries into unified cross-platform tracks
    const allEntries = [...billboard, ...spotify, ...apple];
    let merged = mergeCrossPlatform(allEntries);

    // Load previous week data for momentum and new-entry detection
    const previousTracks = await loadPreviousWeekTracks();

    // Mark new entries
    merged = markNewEntries(merged, previousTracks);

    // Enrich with Spotify audio features + genres
    // Only run if Spotify credentials are configured
    if (process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET) {
      merged = await enrichTracks(merged);
    } else {
      console.warn('[Analyze] Spotify credentials not set — skipping audio feature enrichment');
    }

    // Score momentum
    merged = scoreMomentum(merged);

    // Compute genre stats
    const genreStats = computeGenreStats(merged, previousTracks);

    // Get emerging artists
    const emergingArtists = getEmergingArtists(merged);

    // Get top cross-platform tracks
    const topCrossPlatformTracks = merged
      .filter((t) => platformCount(t) >= 2)
      .sort((a, b) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
      .slice(0, 20);

    // Generate A&R recommendations
    const recommendations = generateRecommendations(merged, genreStats);

    // Build weekly report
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

    // Save processed report
    const processedDir = path.join(process.cwd(), 'data', 'processed');
    await fs.mkdir(processedDir, { recursive: true });
    const reportPath = path.join(processedDir, `weekly-${weekOf}.json`);
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

    return NextResponse.json({ success: true, reportPath, summary: report.rawStats });
  } catch (err) {
    console.error('[Analyze] Error:', err);
    return NextResponse.json(
      { error: String(err) },
      { status: 500 }
    );
  }
}

/** Returns the Monday of the week containing the given date */
function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun, 1=Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}
