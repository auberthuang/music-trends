'use client';

import { useEffect, useState, useCallback } from 'react';
import { WeeklyReport } from '@/lib/types';
import { TrendCard } from '@/components/TrendCard';
import { GenreHeatmap } from '@/components/GenreHeatmap';
import { ArtistMomentum } from '@/components/ArtistMomentum';
import { RecommendationCard } from '@/components/RecommendationCard';
import { WeeklyReportExport } from '@/components/WeeklyReportExport';

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function DashboardPage() {
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [collectStatus, setCollectStatus] = useState<Status>('idle');
  const [analyzeStatus, setAnalyzeStatus] = useState<Status>('idle');
  const [statusMsg, setStatusMsg] = useState('');

  const loadReport = useCallback(async () => {
    try {
      const res = await fetch('/api/report');
      const data = await res.json() as WeeklyReport & { _empty?: boolean };
      setReport(data);
    } catch {
      // silently ignore — empty state UI handles it
    }
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  async function handleCollect() {
    setCollectStatus('loading');
    setStatusMsg('Collecting chart data...');
    try {
      const res = await fetch('/api/collect', { method: 'POST' });
      const data = await res.json() as { success: boolean; results: Record<string, { count: number }>; errors: Record<string, string> };
      if (data.success) {
        const counts = Object.entries(data.results)
          .map(([src, r]) => `${src}: ${r.count}`)
          .join(', ');
        setStatusMsg(`Collected — ${counts}`);
        setCollectStatus('success');
      } else {
        setStatusMsg(`Collect failed: ${JSON.stringify(data.errors)}`);
        setCollectStatus('error');
      }
    } catch (err) {
      setStatusMsg(`Error: ${String(err)}`);
      setCollectStatus('error');
    }
  }

  async function handleAnalyze() {
    setAnalyzeStatus('loading');
    setStatusMsg('Running analysis pipeline...');
    try {
      const res = await fetch('/api/analyze', { method: 'POST' });
      const data = await res.json() as { success: boolean; summary?: Record<string, number>; error?: string };
      if (data.success) {
        setStatusMsg('Analysis complete — reloading report...');
        setAnalyzeStatus('success');
        await loadReport();
        setStatusMsg('');
      } else {
        setStatusMsg(`Analysis failed: ${data.error}`);
        setAnalyzeStatus('error');
      }
    } catch (err) {
      setStatusMsg(`Error: ${String(err)}`);
      setAnalyzeStatus('error');
    }
  }

  const isEmpty = !report || (report as WeeklyReport & { _empty?: boolean })._empty;

  return (
    <main className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Top nav */}
      <header className="border-b border-[#1e1e2e] bg-[#0d0d17] sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-lg">🎵</span>
            <span className="font-bold text-white tracking-tight">Music Trends</span>
            <span className="text-slate-600 text-sm hidden sm:block">A&R Intelligence</span>
          </div>

          <div className="flex items-center gap-2">
            {report && !isEmpty && <WeeklyReportExport report={report} />}

            <button
              onClick={() => { void handleCollect(); }}
              disabled={collectStatus === 'loading'}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1e1e2e] text-slate-300 border border-[#2a2a3e] hover:border-[#7c3aed] hover:text-white transition-colors disabled:opacity-50"
            >
              {collectStatus === 'loading' ? '⟳ Collecting...' : '↓ Collect Data'}
            </button>

            <button
              onClick={() => { void handleAnalyze(); }}
              disabled={analyzeStatus === 'loading'}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-violet-600 text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
            >
              {analyzeStatus === 'loading' ? '⟳ Analyzing...' : '⚡ Run Analysis'}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Status bar */}
        {statusMsg && (
          <div className={`mb-4 px-4 py-2 rounded-lg text-sm border ${
            collectStatus === 'error' || analyzeStatus === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-400'
              : 'bg-violet-500/10 border-violet-500/30 text-violet-400'
          }`}>
            {statusMsg}
          </div>
        )}

        {/* Empty state */}
        {isEmpty && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="text-5xl mb-4">🎵</div>
            <h2 className="text-xl font-semibold text-white mb-2">No data yet</h2>
            <p className="text-slate-500 mb-6 max-w-sm">
              Click &ldquo;Collect Data&rdquo; to pull the latest charts, then &ldquo;Run
              Analysis&rdquo; to generate your A&R intelligence report.
            </p>
            <button
              onClick={() => { void handleCollect(); }}
              className="px-6 py-2.5 rounded-lg font-medium bg-violet-600 text-white hover:bg-violet-700 transition-colors"
            >
              Get Started →
            </button>
          </div>
        )}

        {!isEmpty && report && (
          <>
            {/* Week header */}
            <div className="mb-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-white">
                    Week of {report.weekOf}
                  </h1>
                  <p className="text-slate-500 text-sm mt-0.5">
                    Generated {new Date(report.generatedAt).toLocaleString()}
                  </p>
                </div>
                {/* Raw stats pills */}
                <div className="flex gap-2 flex-wrap text-xs">
                  {[
                    { label: 'Billboard', count: report.rawStats.billboardCount, color: 'text-yellow-400' },
                    { label: 'Spotify', count: report.rawStats.spotifyCount, color: 'text-green-400' },
                    { label: 'Apple', count: report.rawStats.appleCount, color: 'text-rose-400' },
                    { label: 'Cross-Platform', count: report.rawStats.crossPlatformCount, color: 'text-violet-400' },
                  ].map((s) => (
                    <div key={s.label} className="px-3 py-1 rounded-full bg-[#1a1a28] border border-[#2a2a3e]">
                      <span className="text-slate-500">{s.label}: </span>
                      <span className={`font-bold ${s.color}`}>{s.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recommendations */}
            {report.recommendations.length > 0 && (
              <section className="mb-8">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3">
                  A&R Recommendations
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {report.recommendations.map((rec, i) => (
                    <RecommendationCard key={i} rec={rec} />
                  ))}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Genre Heatmap */}
              <div className="lg:col-span-1">
                <div className="bg-[#13131a] rounded-xl border border-[#1e1e2e] p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-4">
                    Genre Distribution
                  </h2>
                  <GenreHeatmap genres={report.trendingGenres} />
                  <div className="mt-2 flex gap-3 text-xs text-slate-600">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#7c3aed] inline-block" />Rising fast</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#4f46e5] inline-block" />Rising</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#3b4058] inline-block" />Flat</span>
                  </div>
                </div>
              </div>

              {/* Top Cross-Platform Tracks */}
              <div className="lg:col-span-2">
                <div className="bg-[#13131a] rounded-xl border border-[#1e1e2e] p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-4">
                    Top Cross-Platform Tracks
                  </h2>
                  <div className="space-y-2">
                    {report.topCrossPlatformTracks.slice(0, 8).map((track, i) => (
                      <TrendCard key={`${track.title}-${i}`} track={track} rank={i + 1} />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Artist Momentum Table */}
            <div className="bg-[#13131a] rounded-xl border border-[#1e1e2e] p-4 mb-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Artist Momentum
                </h2>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-500 inline-block" />
                  New entry
                </div>
              </div>
              <ArtistMomentum tracks={[...report.topCrossPlatformTracks, ...report.emergingArtists].slice(0, 25)} />
            </div>

            {/* Emerging Artists */}
            {report.emergingArtists.length > 0 && (
              <div className="bg-[#13131a] rounded-xl border border-[#1e1e2e] p-4">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-4">
                  Emerging Artists — New to Charts
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {report.emergingArtists.map((track, i) => (
                    <TrendCard key={`${track.artist}-${i}`} track={track} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
