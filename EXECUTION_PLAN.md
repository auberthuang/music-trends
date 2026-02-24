# Music Trends — A&R Intelligence Dashboard
## Execution Plan

---

## 1. Architecture Overview

### Tech Stack
| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router, TypeScript strict) |
| Styling | Tailwind CSS + shadcn/ui |
| Charts | Recharts |
| Scraping | axios + cheerio |
| Storage | JSON files in `/data/` |
| Cron | node-cron (embedded) + GitHub Actions |
| Genre Tags | Spotify Artist API |
| Audio Features | Spotify Audio Features API |

### Folder Structure
```
music-trends/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Dashboard home
│   │   ├── layout.tsx                  # Root layout (dark theme)
│   │   ├── globals.css
│   │   └── api/
│   │       ├── collect/route.ts        # POST: trigger data collection
│   │       ├── analyze/route.ts        # POST: run analysis pipeline
│   │       └── report/route.ts         # GET: fetch latest weekly report
│   ├── components/
│   │   ├── TrendCard.tsx               # Top mover cards
│   │   ├── GenreHeatmap.tsx            # Genre distribution chart
│   │   ├── ArtistMomentum.tsx          # Sortable momentum table
│   │   ├── RecommendationCard.tsx      # A&R recommendation cards
│   │   ├── CrossPlatformBadge.tsx      # Billboard/Spotify/Apple badges
│   │   └── WeeklyReportExport.tsx      # Download report button
│   ├── lib/
│   │   ├── scrapers/
│   │   │   ├── billboard.ts            # Billboard Hot 100 scraper
│   │   │   ├── spotify.ts              # Spotify API + audio features
│   │   │   └── apple-music.ts          # Apple Music RSS feed
│   │   ├── analysis/
│   │   │   ├── cross-platform.ts       # Fuzzy match across sources
│   │   │   ├── genre-analyzer.ts       # Genre clustering + trending
│   │   │   ├── momentum-analyzer.ts    # Position change scoring
│   │   │   └── recommendation-engine.ts # A&R signal generation
│   │   ├── spotify-auth.ts             # Client credentials flow
│   │   └── types.ts                    # All TypeScript interfaces
├── data/
│   ├── raw/                            # YYYY-MM-DD-{source}.json
│   └── processed/                      # weekly-YYYY-MM-DD.json
├── scripts/
│   ├── collect.ts                      # Standalone collection runner
│   └── analyze.ts                      # Standalone analysis runner
├── .github/
│   └── workflows/
│       └── weekly-collect.yml          # Monday 6am UTC cron
├── .env.example
├── EXECUTION_PLAN.md
├── README.md
└── package.json
```

### Data Flow Diagram
```
┌─────────────────────────────────────────────────────────────┐
│                     DATA COLLECTION                          │
│                                                              │
│  Billboard Hot 100       Spotify Charts      Apple Music     │
│  (cheerio scrape)   +   (Web API)      +    (RSS JSON)       │
│        │                    │                    │           │
└────────┼────────────────────┼────────────────────┼──────────┘
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────────────────────────────────────────────────┐
│                     RAW STORAGE                              │
│   /data/raw/billboard-YYYY-MM-DD.json                        │
│   /data/raw/spotify-YYYY-MM-DD.json                          │
│   /data/raw/apple-YYYY-MM-DD.json                            │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    ENRICHMENT LAYER                          │
│                                                              │
│  Cross-platform match → Spotify Audio Features API           │
│  (fuzzy string match)   (BPM, energy, danceability,          │
│                          valence, key, mode)                  │
│                                                              │
│  Genre tags ← Spotify Artist endpoint                        │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    ANALYSIS ENGINE                           │
│                                                              │
│  • Genre clustering (count + momentum across platforms)      │
│  • Artist momentum score (position Δ + platform count)       │
│  • New entry detection (first appearance in top 50)          │
│  • Cross-platform overlap (present on 2+ charts)             │
│  • Sound profile clustering (BPM/energy/valence bands)       │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                 RECOMMENDATION ENGINE                         │
│                                                              │
│  emerging_artist:    new entry + 2+ platforms                │
│  genre_trend:        genre in 5+ top-50 tracks               │
│  cross_platform_hit: top-20 on 2+ platforms                  │
│  sound_pattern:      BPM/energy cluster all trending         │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              PROCESSED STORAGE + DASHBOARD                   │
│                                                              │
│  /data/processed/weekly-YYYY-MM-DD.json                      │
│              │                                               │
│              ▼                                               │
│  Next.js Dashboard (dark theme, mobile-responsive)           │
│  • Weekly summary cards                                      │
│  • Genre heatmap (Recharts bar/radar)                        │
│  • Artist momentum table (sortable)                          │
│  • A&R recommendation cards                                  │
│  • PDF/Markdown export                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Data Sources

### Billboard Hot 100
- **URL:** `https://www.billboard.com/charts/hot-100/`
- **Method:** HTTP GET + cheerio CSS selectors
- **Key selectors:**
  - Rank: `.o-chart-results-list-row-container` → `.c-label`
  - Title: `h3#title-of-a-story`
  - Artist: `span.c-label` (below title)
  - Previous rank / weeks on chart: additional labels in row
- **Rate limiting:** 1 request (single page), retry up to 3x with 2s backoff
- **Cache:** Write to `/data/raw/billboard-YYYY-MM-DD.json`
- **Fallback:** Load most recent cached file if scrape fails

### Spotify
- **Auth:** Client Credentials flow (no user login needed)
  - POST `https://accounts.spotify.com/api/token`
  - Token cached in memory for session duration (1 hour TTL)
- **Top tracks:** Spotify Charts API or featured playlist `37i9dQZEVXbMDoHDwVN2tF` (Global Top 50)
- **Audio Features:** `GET /audio-features/{id}` (BPM, energy, danceability, valence, key)
  - Batch: up to 100 IDs per call → `GET /audio-features?ids=...`
- **Artist genres:** `GET /artists/{id}` → `.genres[]`
- **Env vars:** `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`

### Apple Music
- **URL:** `https://rss.applemarkets.com/us/music/most-played/50/music.json`
- **Method:** HTTP GET (no auth required, public RSS)
- **Parse:** `feed.results[]` → `{ id, name, artistName, genres[0].name }`
- **Fallback:** Retry 3x, then load cached data

---

## 3. Data Pipeline

```
1. collect() — runs every Monday 6am UTC
   a. Scrape Billboard → save raw JSON
   b. Fetch Spotify top 50 + audio features → save raw JSON
   c. Fetch Apple Music RSS → save raw JSON

2. enrich()
   a. Load all 3 raw files for the week
   b. Normalize strings (lowercase, strip features, remove punct)
   c. Fuzzy match across sources → build crossPlatformRank
   d. For each unique track: fetch Spotify audio features (batch)
   e. For each unique artist: fetch Spotify genres (batch, cache)

3. analyze()
   a. genre-analyzer: count genre occurrences, compute momentum vs last week
   b. momentum-analyzer: score = (prevRank - currRank) * 2 + platformCount * 10
   c. new entry detection: isNewEntry = track not in last week's data
   d. cross-platform: tracks present on 2+ charts

4. recommend()
   a. emerging_artist: isNewEntry + 2+ platforms → high urgency
   b. genre_trend: genre count ≥ 5 + rising → medium/high urgency
   c. cross_platform_hit: rank ≤ 20 on 2+ platforms → high urgency
   d. sound_pattern: cluster by BPM band (±10) + energy band (±0.1)

5. save()
   → /data/processed/weekly-YYYY-MM-DD.json (WeeklyReport shape)
```

---

## 4. Analysis Engine

### Genre Clustering (`genre-analyzer.ts`)
- Source: Spotify Artist API `.genres[]` for all artists on charts
- Aggregate: count appearances per genre across all 3 platforms
- Momentum: compare genre count vs previous week's processed file
- Output: `{ genre: string; count: number; momentum: number }[]`

### Momentum Scoring (`momentum-analyzer.ts`)
- Formula: `score = (previousRank - currentRank) * 2 + (platformCount - 1) * 10 + (isNewEntry ? 15 : 0)`
- Higher score = more momentum
- Normalized to 0–100 range across all tracks

### Cross-Platform Matching (`cross-platform.ts`)
- Normalize: `normalize(s) = s.toLowerCase().replace(/feat\..*$/,'').replace(/[^a-z0-9 ]/g,'').trim()`
- Match logic: exact normalized match OR Levenshtein distance ≤ 2 for titles with same first-word artist match
- Build `crossPlatformRank` object per matched track

### Audio Feature Bands
| Feature | Low | Mid | High |
|---------|-----|-----|------|
| BPM | <90 | 90–130 | >130 |
| Energy | <0.4 | 0.4–0.7 | >0.7 |
| Danceability | <0.5 | 0.5–0.7 | >0.7 |
| Valence | <0.3 | 0.3–0.6 | >0.6 |

---

## 5. Recommendation Engine

### Signal Types
1. **emerging_artist** — `isNewEntry && platformCount >= 2` → urgency: high
2. **genre_trend** — `genreCount >= 5 && momentum > 0` → urgency: medium/high based on momentum
3. **cross_platform_hit** — `rank <= 20 on 2+ platforms` → urgency: high
4. **sound_pattern** — 3+ tracks in same BPM±10 + energy±0.1 band all trending → urgency: medium

### Output Shape
Each recommendation: `{ type, title, summary, evidence[], urgency, artists[], tracks[] }`

---

## 6. Frontend (Next.js 15)

### Dark Theme Design System
- Background: `#0a0a0f` (near-black)
- Surface: `#13131a`
- Border: `#1e1e2e`
- Accent: `#7c3aed` (purple — music industry)
- Text primary: `#f8fafc`
- Text muted: `#94a3b8`

### Pages & Components
- `page.tsx` — Dashboard with: weekly header, 4 recommendation cards, genre chart, momentum table, top cross-platform tracks
- `TrendCard.tsx` — Single chart entry with rank, delta arrow, platform badges
- `GenreHeatmap.tsx` — Recharts BarChart sorted by count, colored by momentum
- `ArtistMomentum.tsx` — Sortable table: artist, top track, platforms, momentum score
- `RecommendationCard.tsx` — Colored border by urgency, type icon, evidence bullets
- `WeeklyReportExport.tsx` — Button to download markdown report

### API Routes
| Route | Method | Description |
|-------|--------|-------------|
| `/api/collect` | POST | Run all scrapers, save raw data |
| `/api/analyze` | POST | Run enrichment + analysis + recommendations |
| `/api/report` | GET | Return latest WeeklyReport JSON |

---

## 7. Weekly Automation

### GitHub Actions (`.github/workflows/weekly-collect.yml`)
```yaml
schedule: '0 6 * * 1'  # Every Monday 6am UTC
```
Steps: checkout → install → `npm run collect` → `npm run analyze` → commit data files → push

### Local Cron (alternative)
`scripts/collect.ts` can be invoked via crontab or `node-cron` embedded in Next.js server.

---

## 8. Implementation Order

1. `types.ts` — All interfaces first
2. `spotify-auth.ts` — Token management
3. Scrapers: apple-music.ts (simplest) → spotify.ts → billboard.ts
4. Analysis: cross-platform.ts → genre-analyzer.ts → momentum-analyzer.ts
5. `recommendation-engine.ts`
6. API routes: collect → analyze → report
7. Components: RecommendationCard → TrendCard → GenreHeatmap → ArtistMomentum
8. `page.tsx` — Compose dashboard
9. GitHub Actions workflow
10. README.md
