'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Globe, 
  Cpu, 
  ShieldCheck, 
  Settings 
} from 'lucide-react';
import { cn } from '@/lib/utils';

const BOTTOM_NAV_ITEMS = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Hosts', href: '/hosts', icon: Globe },
  { name: 'SSL', href: '/ssl', icon: ShieldCheck },
  { name: 'Ports', href: '/processes', icon: Cpu },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export default function BottomNav() {
  const pathname = usePathname();

  // Hide bottom nav on login or offline page
  if (pathname === '/login' || pathname === '/offline') {
    return null;
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-card/95 backdrop-blur-lg border-t border-border shadow-2xl safe-area-pb">
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center py-1 transition-all relative group select-none min-h-[44px]",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {/* Active top line accent */}
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full shadow-[0_0_8px_hsl(var(--primary))]" />
              )}

              <div className={cn(
                "h-7 w-7 rounded-lg transition-all flex items-center justify-center",
                isActive ? "bg-primary/15" : "group-active:scale-90"
              )}>
                <Icon className={cn("h-4.5 w-4.5 transition-transform", isActive && "scale-105")} />
              </div>

              <span className={cn(
                "text-[10px] tracking-tight mt-0.5 leading-none",
                isActive ? "font-bold text-foreground" : "font-medium"
              )}>
                {item.name}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
