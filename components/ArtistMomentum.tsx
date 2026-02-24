'use client';

import { useState } from 'react';
import { EnrichedTrack } from '@/lib/types';
import { CrossPlatformBadge } from './CrossPlatformBadge';

interface Props {
  tracks: EnrichedTrack[];
}

type SortKey = 'momentum' | 'rank' | 'platforms';

function platformCount(track: EnrichedTrack): number {
  return Object.keys(track.crossPlatformRank ?? {}).length;
}

export function ArtistMomentum({ tracks }: Props) {
  const [sortBy, setSortBy] = useState<SortKey>('momentum');
  const [asc, setAsc] = useState(false);

  const sorted = [...tracks].sort((a, b) => {
    let val = 0;
    if (sortBy === 'momentum') val = (b.momentumScore ?? 0) - (a.momentumScore ?? 0);
    if (sortBy === 'rank') val = a.rank - b.rank;
    if (sortBy === 'platforms') val = platformCount(b) - platformCount(a);
    return asc ? -val : val;
  });

  const display = sorted.slice(0, 20);

  function handleSort(key: SortKey) {
    if (sortBy === key) setAsc(!asc);
    else { setSortBy(key); setAsc(false); }
  }

  const th = (key: SortKey, label: string) => (
    <th
      className="text-left text-xs text-slate-500 font-medium px-3 py-2 cursor-pointer hover:text-slate-300 select-none whitespace-nowrap"
      onClick={() => handleSort(key)}
    >
      {label}
      {sortBy === key && (
        <span className="ml-1">{asc ? '▲' : '▼'}</span>
      )}
    </th>
  );

  if (display.length === 0) {
    return (
      <div className="text-slate-600 text-sm text-center py-8">
        No momentum data available
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#2a2a3e]">
            <th className="text-left text-xs text-slate-500 font-medium px-3 py-2">Artist</th>
            <th className="text-left text-xs text-slate-500 font-medium px-3 py-2">Track</th>
            {th('rank', 'Rank')}
            <th className="text-left text-xs text-slate-500 font-medium px-3 py-2">Platforms</th>
            {th('momentum', 'Momentum')}
          </tr>
        </thead>
        <tbody>
          {display.map((track, i) => (
            <tr
              key={`${track.title}-${track.artist}-${i}`}
              className="border-b border-[#1e1e2e] hover:bg-[#1a1a28] transition-colors"
            >
              <td className="px-3 py-2 text-white font-medium max-w-[140px] truncate">
                <div className="flex items-center gap-1.5">
                  {track.isNewEntry && (
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0" />
                  )}
                  <span className="truncate">{track.artist}</span>
                </div>
              </td>
              <td className="px-3 py-2 text-slate-400 max-w-[160px] truncate">
                {track.title}
              </td>
              <td className="px-3 py-2 text-slate-300 font-mono text-center">
                #{track.rank}
              </td>
              <td className="px-3 py-2">
                <CrossPlatformBadge platforms={track.crossPlatformRank ?? {}} />
              </td>
              <td className="px-3 py-2 text-right">
                <div
                  className="inline-block text-xs font-bold px-2 py-0.5 rounded"
                  style={{
                    backgroundColor: `rgba(124, 58, 237, ${0.1 + ((track.momentumScore ?? 0) / 100) * 0.4})`,
                    color: `rgba(196, 181, 253, ${0.5 + ((track.momentumScore ?? 0) / 100) * 0.5})`,
                  }}
                >
                  {track.momentumScore ?? '—'}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
