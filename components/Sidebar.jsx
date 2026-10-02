'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Globe, 
  Cpu, 
  ShieldCheck, 
  FileCode2, 
  FileText, 
  Settings,
  Layers,
  ArrowUpRight
} from 'lucide-react';

const NAV_ITEMS = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Proxy & Hosts', href: '/hosts', icon: Globe, badge: 'Live' },
  { name: 'VPS Apps & Ports', href: '/processes', icon: Cpu, badge: 'Auto' },
  { name: 'SSL Certificates', href: '/ssl', icon: ShieldCheck },
  { name: 'Config Editor & Backups', href: '/configs', icon: FileCode2 },
  { name: 'Live Logs Explorer', href: '/logs', icon: FileText },
  { name: 'System Settings', href: '/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[#0a0f1d] border-r border-slate-800/80 flex flex-col justify-between shrink-0 hidden md:flex min-h-[calc(100vh-4rem)]">
      <div className="p-4 space-y-6">
        <div>
          <span className="px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Navigation
          </span>
          <nav className="mt-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/15 to-teal-500/5 text-cyan-300 border border-cyan-500/20 font-semibold shadow-sm'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-4 w-4 transition-colors ${
                      isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`} />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                      isActive 
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' 
                        : 'bg-slate-800 text-slate-400 group-hover:text-slate-300'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Quick VPS Guide Card */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950 border border-slate-800/80 space-y-2">
          <div className="flex items-center space-x-2 text-cyan-400">
            <Layers className="h-4 w-4" />
            <span className="text-xs font-semibold">Master Academy Stack</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Deploy your Next.js quiz apps, Node APIs and static portals with zero terminal downtime.
          </p>
          <div className="pt-1">
            <Link 
              href="/processes"
              className="inline-flex items-center space-x-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300"
            >
              <span>Scan Active VPS Ports</span>
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Info Footer */}
      <div className="p-4 border-t border-slate-800/60 bg-[#080d1a]/50">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>NginxPulse v1.0</span>
          <span className="text-emerald-400 flex items-center space-x-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block"></span>
            <span>Zero-Downtime Engine</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
