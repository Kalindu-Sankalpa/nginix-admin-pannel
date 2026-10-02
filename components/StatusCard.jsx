import React from 'react';

export default function StatusCard({ title, value, subtitle, icon: Icon, color = 'cyan', badge }) {
  const colorMap = {
    cyan: 'from-cyan-500/10 to-teal-500/5 text-cyan-400 border-cyan-500/20 shadow-cyan-950/20',
    emerald: 'from-emerald-500/10 to-teal-500/5 text-emerald-400 border-emerald-500/20 shadow-emerald-950/20',
    amber: 'from-amber-500/10 to-orange-500/5 text-amber-400 border-amber-500/20 shadow-amber-950/20',
    purple: 'from-purple-500/10 to-indigo-500/5 text-purple-400 border-purple-500/20 shadow-purple-950/20',
    rose: 'from-rose-500/10 to-red-500/5 text-rose-400 border-rose-500/20 shadow-rose-950/20',
  };

  const iconBgMap = {
    cyan: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    rose: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  };

  return (
    <div className={`p-5 rounded-2xl bg-gradient-to-b bg-[#0f172a]/90 border shadow-lg transition-all hover:translate-y-[-2px] ${colorMap[color] || colorMap.cyan}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</span>
        {Icon && (
          <div className={`p-2 rounded-xl border ${iconBgMap[color] || iconBgMap.cyan}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline space-x-2">
        <span className="text-2xl font-bold text-slate-100 tracking-tight">{value}</span>
        {badge && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            {badge}
          </span>
        )}
      </div>

      {subtitle && (
        <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
      )}
    </div>
  );
}
