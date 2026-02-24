'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

interface GenreStat {
  genre: string;
  count: number;
  momentum: number;
}

interface Props {
  genres: GenreStat[];
}

function momentumColor(momentum: number): string {
  if (momentum > 3) return '#7c3aed'; // strong rise — purple
  if (momentum > 0) return '#4f46e5'; // mild rise — indigo
  if (momentum === 0) return '#3b4058'; // flat — muted
  return '#1e293b'; // falling — dark
}

const CustomTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: GenreStat }>;
}) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-[#1a1a28] border border-[#2a2a3e] rounded p-2 text-xs">
      <p className="font-semibold text-white capitalize">{d.genre}</p>
      <p className="text-slate-400">{d.count} tracks</p>
      <p
        className={
          d.momentum > 0
            ? 'text-emerald-400'
            : d.momentum < 0
            ? 'text-red-400'
            : 'text-slate-500'
        }
      >
        {d.momentum > 0 ? `▲ ${d.momentum}` : d.momentum < 0 ? `▼ ${Math.abs(d.momentum)}` : '→'}{' '}
        vs last week
      </p>
    </div>
  );
};

export function GenreHeatmap({ genres }: Props) {
  const data = genres.slice(0, 12);

  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-slate-600 text-sm">
        No genre data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 60 }}>
        <XAxis
          dataKey="genre"
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          angle={-40}
          textAnchor="end"
          interval={0}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fill: '#475569', fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={24}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={momentumColor(entry.momentum)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
