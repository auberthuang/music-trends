# Music Trends — A&R Intelligence Dashboard

A weekly A&R intelligence dashboard that pulls data from Billboard, Spotify, and Apple Music Charts, analyzes trending genres/artists/metadata, and generates actionable recommendations for A&R executives and music marketers.

## Overview

- **Billboard Hot 100** — scraped via cheerio
- **Spotify Global Top 50** — fetched via Spotify Web API (client credentials)
- **Apple Music Most Played** — fetched from public RSS feed
- **Audio features** — BPM, energy, danceability, valence via Spotify Audio Features API
- **Genre tags** — from Spotify Artist API
- **Analysis** — cross-platform matching, momentum scoring, genre clustering
- **Recommendations** — emerging artists, genre trends, cross-platform hits, sound patterns

## Setup

### 1. Clone & install

```bash
git clone https://github.com/auberthuang/music-trends.git
cd music-trends
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
```

Get credentials at: https://developer.spotify.com/dashboard

### 3. Run the dev server

```bash
npm run dev
```

Open http://localhost:3000

### 4. Collect & analyze data

From the dashboard, click **↓ Collect Data** then **⚡ Run Analysis**.

Or from the command line:

```bash
npm run collect   # Pull latest charts from all 3 sources
npm run analyze   # Run enrichment + analysis + generate weekly report
```

## Architecture

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, TypeScript strict) |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Scraping | axios + cheerio |
| Storage | JSON files in `/data/` |
| Audio features | Spotify Web API |

### Data Flow

```
Billboard (cheerio) + Spotify (Web API) + Apple Music (RSS)
    ↓
Raw JSON files in /data/raw/YYYY-MM-DD-{source}.json
    ↓
Cross-platform fuzzy matching (normalize + Levenshtein)
    ↓
Spotify enrichment (audio features + artist genres)
    ↓
Momentum scoring + genre clustering + new entry detection
    ↓
A&R recommendations (4 signal types)
    ↓
/data/processed/weekly-YYYY-MM-DD.json → Dashboard
```

### Folder Structure

```
music-trends/
├── app/
│   ├── page.tsx              # Dashboard home
│   ├── layout.tsx
│   └── api/
│       ├── collect/route.ts  # POST: trigger data collection
│       ├── analyze/route.ts  # POST: run full analysis pipeline
│       └── report/route.ts   # GET: fetch latest weekly report
├── components/
│   ├── TrendCard.tsx
│   ├── GenreHeatmap.tsx
│   ├── ArtistMomentum.tsx
│   ├── RecommendationCard.tsx
│   ├── CrossPlatformBadge.tsx
│   └── WeeklyReportExport.tsx
├── lib/
│   ├── scrapers/
│   │   ├── billboard.ts
│   │   ├── spotify.ts
│   │   └── apple-music.ts
│   ├── analysis/
│   │   ├── cross-platform.ts
│   │   ├── genre-analyzer.ts
│   │   ├── momentum-analyzer.ts
│   │   └── recommendation-engine.ts
│   ├── spotify-auth.ts
│   └── types.ts
├── data/
│   ├── raw/          # Raw scraped data
│   └── processed/    # Weekly analysis output
└── scripts/
    ├── collect.ts    # Standalone collection runner
    └── analyze.ts    # Standalone analysis runner
```

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/collect` | `POST` | Run all scrapers, save raw data to `/data/raw/` |
| `/api/analyze` | `POST` | Enrich + analyze + generate `/data/processed/weekly-*.json` |
| `/api/report` | `GET` | Return the latest `WeeklyReport` JSON |

## Weekly Automation

### GitHub Actions (recommended)

Set repository secrets `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`, then the workflow at `.github/workflows/weekly-collect.yml` runs automatically every Monday at 6am UTC.

Manual trigger: Go to **Actions → Weekly Chart Collection → Run workflow**.

### Local cron

```bash
# Add to crontab (runs every Monday at 6am local time)
0 6 * * 1 cd /path/to/music-trends && npm run collect && npm run analyze
```

## Adding New Data Sources

1. Create `lib/scrapers/new-source.ts` exporting `scrapeNewSource(): Promise<ChartEntry[]>`
2. Add the source literal to `ChartEntry.source` in `lib/types.ts`
3. Call it in `app/api/collect/route.ts` and `scripts/collect.ts`
4. Add platform badge config in `components/CrossPlatformBadge.tsx`

## Report Export

From the dashboard header, use:
- **↓ Export Markdown** — human-readable A&R brief
- **↓ Export JSON** — raw `WeeklyReport` data for further processing
