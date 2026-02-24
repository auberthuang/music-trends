import { NextResponse } from 'next/server';
import { scrapeBillboard } from '@/lib/scrapers/billboard';
import { fetchSpotifyTop50 } from '@/lib/scrapers/spotify';
import { scrapeAppleMusic } from '@/lib/scrapers/apple-music';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Vercel timeout in seconds

export async function POST() {
  const results: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  // Run all scrapers, collecting errors without failing fast
  await Promise.allSettled([
    scrapeBillboard()
      .then((data) => { results.billboard = { count: data.length }; })
      .catch((err: unknown) => { errors.billboard = String(err); }),

    fetchSpotifyTop50()
      .then((data) => { results.spotify = { count: data.length }; })
      .catch((err: unknown) => { errors.spotify = String(err); }),

    scrapeAppleMusic()
      .then((data) => { results.apple = { count: data.length }; })
      .catch((err: unknown) => { errors.apple = String(err); }),
  ]);

  const hasData = Object.keys(results).length > 0;
  return NextResponse.json(
    { success: hasData, results, errors, collectedAt: new Date().toISOString() },
    { status: hasData ? 200 : 500 }
  );
}
