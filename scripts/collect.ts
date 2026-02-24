#!/usr/bin/env tsx
/**
 * Standalone data collection script.
 * Usage: npm run collect
 * Or via cron: 0 6 * * 1 cd /path/to/music-trends && npm run collect
 */
import 'dotenv/config';
import { scrapeBillboard } from '../lib/scrapers/billboard';
import { fetchSpotifyTop50 } from '../lib/scrapers/spotify';
import { scrapeAppleMusic } from '../lib/scrapers/apple-music';

async function main() {
  console.log('=== Music Trends Data Collection ===');
  console.log(`Started: ${new Date().toISOString()}\n`);

  const results = await Promise.allSettled([
    scrapeBillboard().then((d) => ({ source: 'Billboard', count: d.length })),
    fetchSpotifyTop50().then((d) => ({ source: 'Spotify', count: d.length })),
    scrapeAppleMusic().then((d) => ({ source: 'Apple Music', count: d.length })),
  ]);

  for (const result of results) {
    if (result.status === 'fulfilled') {
      console.log(`✓ ${result.value.source}: ${result.value.count} tracks collected`);
    } else {
      console.error(`✗ Failed:`, result.reason);
    }
  }

  const successCount = results.filter((r) => r.status === 'fulfilled').length;
  console.log(`\nCompleted: ${successCount}/3 sources collected`);
  console.log(`Finished: ${new Date().toISOString()}`);

  if (successCount === 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
