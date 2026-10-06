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
import { Badge } from '@/components/ui/badge';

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
    <aside className="w-64 bg-card/60 border-r border-border flex flex-col justify-between shrink-0 hidden md:flex min-h-[calc(100vh-4rem)]">
      <div className="p-4 space-y-6">
        <div>
          <span className="px-3 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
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
                      ? 'bg-primary/15 text-primary border border-primary/25 font-bold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-4 w-4 transition-colors ${
                      isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                    }`} />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <Badge variant={isActive ? "default" : "secondary"} className="text-[9px] py-0 px-1.5">
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Quick VPS Guide Card */}
        <div className="p-3.5 rounded-2xl bg-card border border-border space-y-2 shadow-sm">
          <div className="flex items-center space-x-2 text-primary">
            <Layers className="h-4 w-4" />
            <span className="text-xs font-semibold">Master Academy Stack</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Deploy your Next.js quiz apps, Node APIs and static portals with zero terminal downtime.
          </p>
          <div className="pt-1">
            <Link 
              href="/processes"
              className="inline-flex items-center space-x-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <span>Scan Active VPS Ports</span>
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Info Footer */}
      <div className="p-4 border-t border-border bg-card/30">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>NginxPulse PWA</span>
          <span className="text-emerald-400 flex items-center space-x-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 inline-block"></span>
            <span>Zero-Downtime</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
