'use client';

import { WeeklyReport } from '@/lib/types';

interface Props {
  report: WeeklyReport;
}

function buildMarkdown(report: WeeklyReport): string {
  const lines: string[] = [
    `# A&R Intelligence Report — Week of ${report.weekOf}`,
    `_Generated: ${new Date(report.generatedAt).toLocaleString()}_`,
    '',
    '## Summary',
    `- Billboard tracks: ${report.rawStats.billboardCount}`,
    `- Spotify tracks: ${report.rawStats.spotifyCount}`,
    `- Apple Music tracks: ${report.rawStats.appleCount}`,
    `- Cross-platform overlap: ${report.rawStats.crossPlatformCount}`,
    '',
    '## A&R Recommendations',
    '',
  ];

  for (const rec of report.recommendations) {
    lines.push(`### ${rec.title}`);
    lines.push(`**Type:** ${rec.type} | **Urgency:** ${rec.urgency.toUpperCase()}`);
    lines.push('');
    lines.push(rec.summary);
    lines.push('');
    lines.push('**Evidence:**');
    for (const e of rec.evidence) lines.push(`- ${e}`);
    lines.push('');
    lines.push(`**Artists:** ${rec.artists.join(', ')}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  lines.push('## Trending Genres');
  lines.push('');
  lines.push('| Genre | Tracks | Momentum |');
  lines.push('|-------|--------|----------|');
  for (const g of report.trendingGenres) {
    const m =
      g.momentum > 0 ? `▲ ${g.momentum}` : g.momentum < 0 ? `▼ ${Math.abs(g.momentum)}` : '→';
    lines.push(`| ${g.genre} | ${g.count} | ${m} |`);
  }
  lines.push('');

  lines.push('## Top Cross-Platform Tracks');
  lines.push('');
  lines.push('| Rank | Title | Artist | Platforms | Momentum |');
  lines.push('|------|-------|--------|-----------|----------|');
  for (const t of report.topCrossPlatformTracks.slice(0, 20)) {
    const platforms = Object.entries(t.crossPlatformRank ?? {})
      .map(([s, r]) => `${s}#${r}`)
      .join(', ');
    lines.push(`| ${t.rank} | ${t.title} | ${t.artist} | ${platforms} | ${t.momentumScore ?? '—'} |`);
  }
  lines.push('');

  lines.push('## Emerging Artists');
  lines.push('');
  for (const t of report.emergingArtists) {
    lines.push(`- **${t.artist}** — "${t.title}" (momentum: ${t.momentumScore ?? '—'})`);
  }

  return lines.join('\n');
}

export function WeeklyReportExport({ report }: Props) {
  function downloadMarkdown() {
    const md = buildMarkdown(report);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ar-report-${report.weekOf}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function downloadJSON() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ar-report-${report.weekOf}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex gap-2">
      <button
        onClick={downloadMarkdown}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-violet-600/20 text-violet-400 border border-violet-500/30 hover:bg-violet-600/30 transition-colors"
      >
        ↓ Export Markdown
      </button>
      <button
        onClick={downloadJSON}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-600/20 text-slate-400 border border-slate-500/30 hover:bg-slate-600/30 transition-colors"
      >
        ↓ Export JSON
      </button>
    </div>
  );
}
