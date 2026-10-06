'use client';

import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, Server, ArrowRight, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

export default function OfflinePage() {
  const [retrying, setRetrying] = useState(false);
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      window.location.href = '/dashboard';
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Heartbeat check every 4 seconds
    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/nginx/status', { method: 'HEAD', cache: 'no-store' });
        if (res.ok) {
          setIsOnline(true);
          window.location.href = '/dashboard';
        }
      } catch (e) {
        // Still offline
      }
    }, 4000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      const res = await fetch('/api/nginx/status', { method: 'HEAD', cache: 'no-store' });
      if (res.ok) {
        window.location.href = '/dashboard';
        return;
      }
    } catch (e) {}
    setTimeout(() => setRetrying(false), 800);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Top right theme toggle */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Subtle background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-muted/20 blur-[130px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <Card className="border-border bg-card/90 shadow-2xl backdrop-blur-xl">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/60 border border-border shadow-inner">
              <div className="relative">
                <WifiOff className="h-8 w-8 text-amber-500 animate-pulse" />
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center space-x-2 mb-2">
              <Badge variant="warning">PWA Standalone Mode</Badge>
              <Badge variant="secondary">Offline View</Badge>
            </div>

            <CardTitle className="text-xl">Network Disconnected</CardTitle>
            <CardDescription>
              NginxPulse cannot reach the VPS backend. Changes and systemctl reloads are safely paused until connectivity is restored.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">PWA Offline Cache</span>
                <span className="text-emerald-500 dark:text-emerald-400 font-semibold flex items-center space-x-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Shell Cached</span>
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Auto-Reconnect</span>
                <span className="text-foreground font-semibold flex items-center space-x-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-foreground animate-ping inline-block" />
                  <span>Scanning Network...</span>
                </span>
              </div>
            </div>

            <div className="text-[11px] text-muted-foreground text-center">
              Once your internet or local VPS connection reconnects, NginxPulse will automatically resume your session.
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-2">
            <Button
              variant="gradient"
              className="w-full"
              onClick={handleRetry}
              loading={retrying}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              <span>Retry Connection Now</span>
            </Button>

            <Button
              variant="ghost"
              className="w-full text-xs text-muted-foreground hover:text-foreground"
              asChild
            >
              <Link href="/dashboard">
                <span>Attempt Cached Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* Brand footer */}
        <div className="mt-6 flex items-center justify-center space-x-2 text-muted-foreground text-xs">
          <Server className="h-3.5 w-3.5 text-foreground" />
          <span>NginxPulse Zero-Downtime Engine</span>
        </div>
      </div>
    </div>
  );
}
