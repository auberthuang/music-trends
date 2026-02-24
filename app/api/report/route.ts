import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { WeeklyReport } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const processedDir = path.join(process.cwd(), 'data', 'processed');

  try {
    const files = await fs.readdir(processedDir);
    const weeklyFiles = files
      .filter((f) => f.startsWith('weekly-') && f.endsWith('.json'))
      .sort()
      .reverse();

    if (weeklyFiles.length === 0) {
      // Return empty report structure if no data yet
      return NextResponse.json({
        weekOf: new Date().toISOString().split('T')[0],
        generatedAt: new Date().toISOString(),
        topCrossPlatformTracks: [],
        emergingArtists: [],
        trendingGenres: [],
        recommendations: [],
        rawStats: { billboardCount: 0, spotifyCount: 0, appleCount: 0, crossPlatformCount: 0 },
        _empty: true,
      } satisfies WeeklyReport & { _empty: boolean });
    }

    const content = await fs.readFile(path.join(processedDir, weeklyFiles[0]), 'utf-8');
    const report = JSON.parse(content) as WeeklyReport;
    return NextResponse.json(report);
  } catch {
    return NextResponse.json(
      { error: 'Failed to load report data' },
      { status: 500 }
    );
  }
}
