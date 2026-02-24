'use client';

import { EnrichedTrack } from '@/lib/types';
import { CrossPlatformBadge } from './CrossPlatformBadge';

interface Props {
  track: EnrichedTrack;
  rank?: number;
}

export function TrendCard({ track, rank }: Props) {
  const rankDelta =
    track.previousRank != null ? track.previousRank - track.rank : null;

  const deltaColor =
    rankDelta == null
      ? 'text-slate-500'
      : rankDelta > 0
      ? 'text-emerald-400'
      : rankDelta < 0
      ? 'text-red-400'
      : 'text-slate-500';

  const deltaSymbol =
    rankDelta == null
      ? '—'
      : rankDelta > 0
      ? `▲ ${rankDelta}`
      : rankDelta < 0
      ? `▼ ${Math.abs(rankDelta)}`
      : '→';

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-[#1a1a28] border border-[#2a2a3e] hover:border-[#3d3d5c] transition-colors">
      {/* Rank */}
      <div className="flex-shrink-0 w-8 text-center">
        <span className="text-lg font-bold text-slate-300">
          {rank ?? track.rank}
        </span>
        <div className={`text-xs font-mono ${deltaColor}`}>{deltaSymbol}</div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-white truncate text-sm leading-tight">
          {track.title}
        </p>
        <p className="text-slate-400 text-xs truncate mt-0.5">{track.artist}</p>

        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <CrossPlatformBadge platforms={track.crossPlatformRank ?? {}} />

          {track.isNewEntry && (
            <span className="px-1.5 py-0.5 rounded text-xs bg-violet-500/20 text-violet-400 border border-violet-500/30 font-semibold">
              NEW
            </span>
          )}
        </div>

        {/* Audio features mini row */}
        {(track.bpm || track.energy) && (
          <div className="mt-1.5 flex gap-3 text-xs text-slate-500 font-mono">
            {track.bpm && <span>{track.bpm} BPM</span>}
            {track.energy && (
              <span>⚡ {(track.energy * 100).toFixed(0)}%</span>
            )}
            {track.danceability && (
              <span>💃 {(track.danceability * 100).toFixed(0)}%</span>
            )}
          </div>
        )}
      </div>

      {/* Momentum score */}
      {track.momentumScore != null && (
        <div className="flex-shrink-0 text-right">
          <div
            className="text-xs font-bold px-2 py-1 rounded"
            style={{
              backgroundColor: `rgba(124, 58, 237, ${0.1 + (track.momentumScore / 100) * 0.5})`,
              color: `rgba(196, 181, 253, ${0.5 + (track.momentumScore / 100) * 0.5})`,
            }}
          >
            {track.momentumScore}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">score</div>
        </div>
      )}
    </div>
  );
}
