'use client';

const stats = [
  { label: 'Total Games', value: '142', delta: '+12 this month', positive: true },
  { label: 'Win Rate', value: '58%', delta: '+3% vs last month', positive: true },
  { label: 'Avg Accuracy', value: '87.4', delta: '-1.2 vs last month', positive: false },
  { label: 'Blunders / Game', value: '1.3', delta: '-0.4 vs last month', positive: true },
];

export function DashboardStats() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-surface-border border border-surface-border">
      {stats.map(({ label, value, delta, positive }) => (
        <div key={label} className="bg-[#0a0a0a] px-6 py-5 flex flex-col gap-2">
          <span className="text-[10px] uppercase tracking-widest text-zinc-600">{label}</span>
          <span className="text-3xl font-bold font-mono text-zinc-100">{value}</span>
          <span className={`text-[10px] font-medium ${positive ? 'text-emerald-500' : 'text-red-400'}`}>
            {delta}
          </span>
        </div>
      ))}
    </div>
  );
}
