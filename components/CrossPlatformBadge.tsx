'use client';

interface Props {
  platforms: { billboard?: number; spotify?: number; apple?: number };
}

const PLATFORM_CONFIG = {
  billboard: { label: 'BB', color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  spotify: { label: 'SP', color: 'bg-green-500/20 text-green-400 border-green-500/30' },
  apple: { label: 'AM', color: 'bg-rose-500/20 text-rose-400 border-rose-500/30' },
} as const;

export function CrossPlatformBadge({ platforms }: Props) {
  const entries = Object.entries(platforms).filter(([, rank]) => rank !== undefined) as [
    keyof typeof PLATFORM_CONFIG,
    number
  ][];

  if (entries.length === 0) return null;

  return (
    <div className="flex gap-1 flex-wrap">
      {entries.map(([source, rank]) => {
        const cfg = PLATFORM_CONFIG[source];
        return (
          <span
            key={source}
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono border ${cfg.color}`}
            title={`${source} #${rank}`}
          >
            {cfg.label}
            <span className="ml-1 opacity-70">#{rank}</span>
          </span>
        );
      })}
    </div>
  );
}
