'use client';

import { ARRecommendation } from '@/lib/types';

interface Props {
  rec: ARRecommendation;
}

const TYPE_CONFIG = {
  emerging_artist: {
    icon: '🌱',
    label: 'Emerging Artist',
    borderColor: 'border-violet-500/50',
    bgColor: 'bg-violet-500/5',
    badgeColor: 'bg-violet-500/20 text-violet-400',
  },
  genre_trend: {
    icon: '📈',
    label: 'Genre Trend',
    borderColor: 'border-blue-500/50',
    bgColor: 'bg-blue-500/5',
    badgeColor: 'bg-blue-500/20 text-blue-400',
  },
  cross_platform_hit: {
    icon: '🔥',
    label: 'Cross-Platform Hit',
    borderColor: 'border-orange-500/50',
    bgColor: 'bg-orange-500/5',
    badgeColor: 'bg-orange-500/20 text-orange-400',
  },
  sound_pattern: {
    icon: '🎵',
    label: 'Sound Pattern',
    borderColor: 'border-cyan-500/50',
    bgColor: 'bg-cyan-500/5',
    badgeColor: 'bg-cyan-500/20 text-cyan-400',
  },
} as const;

const URGENCY_COLORS = {
  high: 'bg-red-500/20 text-red-400 border border-red-500/30',
  medium: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
  low: 'bg-slate-500/20 text-slate-400 border border-slate-500/30',
} as const;

export function RecommendationCard({ rec }: Props) {
  const cfg = TYPE_CONFIG[rec.type];

  return (
    <div
      className={`rounded-xl border-l-4 ${cfg.borderColor} ${cfg.bgColor} border border-[#2a2a3e] p-4`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">{cfg.icon}</span>
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${cfg.badgeColor}`}>
            {cfg.label}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded font-medium ${URGENCY_COLORS[rec.urgency]}`}>
            {rec.urgency.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Title */}
      <h3 className="text-white font-semibold text-sm leading-snug mb-1">{rec.title}</h3>

      {/* Summary */}
      <p className="text-slate-400 text-xs leading-relaxed mb-3">{rec.summary}</p>

      {/* Evidence bullets */}
      <ul className="space-y-1">
        {rec.evidence.slice(0, 4).map((item, i) => (
          <li key={i} className="flex gap-2 text-xs text-slate-500">
            <span className="text-slate-600 flex-shrink-0 mt-0.5">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>

      {/* Artist pills */}
      {rec.artists.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {rec.artists.slice(0, 5).map((artist, i) => (
            <span
              key={i}
              className="text-xs px-2 py-0.5 rounded-full bg-[#2a2a3e] text-slate-300 border border-[#3a3a50]"
            >
              {artist}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
