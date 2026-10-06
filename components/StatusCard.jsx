import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function StatusCard({ title, value, subtitle, icon: Icon, color = 'zinc', badge }) {
  const iconColorMap = {
    zinc: 'bg-muted text-foreground border-border',
    cyan: 'bg-muted text-foreground border-border',
    default: 'bg-muted text-foreground border-border',
    emerald: 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/20',
    purple: 'bg-purple-500/10 text-purple-500 dark:text-purple-400 border-purple-500/20',
    rose: 'bg-destructive/10 text-destructive border-destructive/20',
  };

  return (
    <Card className="p-3.5 sm:p-5 border-border bg-card/80 transition-all hover:translate-y-[-2px] hover:border-foreground/30 hover:shadow-md flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-1.5 sm:gap-2">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-snug min-w-0 line-clamp-2">{title}</span>
          {Icon && (
            <div className={cn("p-1.5 sm:p-2 rounded-xl border shrink-0 flex items-center justify-center", iconColorMap[color] || iconColorMap.zinc)}>
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
          )}
        </div>

        <div className="mt-2.5 sm:mt-3 flex flex-wrap items-baseline gap-1.5">
          <span className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{value}</span>
          {badge && (
            <Badge variant="secondary" className="text-[10px] font-semibold whitespace-nowrap shrink-0 py-0 px-1.5">
              {badge}
            </Badge>
          )}
        </div>
      </div>

      {subtitle && (
        <p className="mt-1 text-xs text-muted-foreground truncate">{subtitle}</p>
      )}
    </Card>
  );
}
