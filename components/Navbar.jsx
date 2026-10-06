'use client';

import React, { useState, useEffect } from 'react';
import { 
  Server, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  LogOut, 
  Terminal, 
  Download,
  Wifi,
  WifiOff,
  Menu,
  X,
  LayoutDashboard, 
  Globe, 
  Cpu, 
  ShieldCheck, 
  FileCode2, 
  FileText, 
  Settings,
} from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Toast } from '@/components/ui/toast';
import { promptPwaInstall } from '@/components/PwaRegister';
import ThemeToggle from '@/components/ThemeToggle';

const NAV_ITEMS = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Proxy & Hosts', href: '/hosts', icon: Globe, badge: 'Live' },
  { name: 'VPS Apps & Ports', href: '/processes', icon: Cpu, badge: 'Auto' },
  { name: 'SSL Certificates', href: '/ssl', icon: ShieldCheck },
  { name: 'Config Editor & Backups', href: '/configs', icon: FileCode2 },
  { name: 'Live Logs Explorer', href: '/logs', icon: FileText },
  { name: 'System Settings', href: '/settings', icon: Settings },
];

export default function Navbar({ onRefreshData }) {
  const router = useRouter();
  const pathname = usePathname();
  const [nginxStatus, setNginxStatus] = useState({ isRunning: true, version: 'nginx/1.24', isSimulated: false });
  const [user, setUser] = useState(null);
  const [testing, setTesting] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [showTestModal, setShowTestModal] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [canInstallPwa, setCanInstallPwa] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/nginx/status');
      if (res.ok) {
        const data = await res.json();
        setNginxStatus(data);
        setIsOnline(true);
      }
    } catch (e) {
      setIsOnline(false);
    }
  };

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        router.push('/login');
      }
    } catch (e) {
      router.push('/login');
    }
  };

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    fetchUser();
    fetchStatus();

    const interval = setInterval(fetchStatus, 8000);

    // PWA install listener
    if (typeof window !== 'undefined' && window.__pwaInstallPrompt) {
      setCanInstallPwa(true);
    }
    const handleInstallable = () => setCanInstallPwa(true);
    const handleInstalled = () => setCanInstallPwa(false);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('pwa-installable', handleInstallable);
    window.addEventListener('pwa-installed', handleInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pwa-installable', handleInstallable);
      window.removeEventListener('pwa-installed', handleInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const showToast = (text, isError = false) => {
    setToastMessage({ text, isError });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleTestConfig = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/nginx/test', { method: 'POST' });
      const data = await res.json();
      setTestResult(data);
      setShowTestModal(true);
    } catch (e) {
      setTestResult({ success: false, output: e.message });
      setShowTestModal(true);
    } finally {
      setTesting(false);
    }
  };

  const handleReloadNginx = async () => {
    setReloading(true);
    try {
      const res = await fetch('/api/nginx/reload', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Nginx reloaded successfully with zero downtime!');
        fetchStatus();
        if (onRefreshData) onRefreshData();
      } else {
        showToast(data.error || 'Failed to reload Nginx', true);
      }
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setReloading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (e) {
      router.push('/login');
    }
  };

  const handleInstallClick = async () => {
    await promptPwaInstall();
  };

  return (
    <>
      <header className="h-16 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-40 px-3 sm:px-4 md:px-6 flex items-center justify-between">
        {/* Left: Hamburger (mobile) & Brand */}
        <div className="flex items-center space-x-1.5 sm:space-x-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden text-muted-foreground hover:text-foreground shrink-0 h-8 w-8 sm:h-9 sm:w-9"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </Button>

          <Link href="/dashboard" className="flex items-center space-x-2 sm:space-x-2.5 min-w-0">
            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm shrink-0">
              <Server className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 min-w-0">
                <span className="font-bold text-sm sm:text-lg tracking-tight text-foreground truncate">
                  NginxPulse
                </span>
                <Badge variant="outline" className="text-[9px] uppercase font-bold border-border text-foreground py-0 px-1.5 hidden sm:inline-flex shrink-0">
                  PWA
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground hidden lg:block">Automated Reverse Proxy & Web Server Controller</p>
            </div>
          </Link>
        </div>

        {/* Right: Actions, Badges & User */}
        <div className="flex items-center space-x-1 sm:space-x-2 md:space-x-3 shrink-0">
          {/* Network Online / Offline Pill */}
          <div className="hidden lg:flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-muted/50 border border-border text-[11px]">
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-400 font-medium">Online</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-amber-400 font-medium">Offline (Cached)</span>
              </>
            )}
          </div>

          {/* Nginx Live Status Badge */}
          <div className="hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-muted/40 border border-border text-xs">
            <span className="relative flex h-2 w-2">
              {nginxStatus.isRunning ? (
                <>
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </>
              ) : (
                <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive"></span>
              )}
            </span>
            <span className="font-medium text-foreground/90">
              {nginxStatus.isRunning ? 'Nginx Active' : 'Nginx Stopped'}
            </span>
            {nginxStatus.isSimulated && (
              <Badge variant="warning" className="text-[9px] py-0 px-1">
                Dev Mode
              </Badge>
            )}
          </div>

          {/* PWA Install Button (when installable) */}
          {canInstallPwa && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleInstallClick}
              title="Install App"
              aria-label="Install App"
              className="h-8 w-8 sm:w-auto px-0 sm:px-3 text-xs border-primary/40 text-primary hover:bg-primary/10 shadow-sm shrink-0 flex items-center justify-center"
            >
              <Download className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Install App</span>
            </Button>
          )}

          {/* Test Syntax Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestConfig}
            disabled={testing}
            loading={testing}
            className="hidden sm:inline-flex text-xs h-8 items-center"
          >
            <Terminal className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <span className="hidden md:inline">Test Syntax</span>
            <span className="md:hidden">Test</span>
          </Button>

          {/* Reload Nginx Button */}
          <Button
            variant="default"
            size="sm"
            onClick={handleReloadNginx}
            disabled={reloading}
            loading={reloading}
            title="Reload Nginx"
            aria-label="Reload Nginx"
            className="h-8 w-8 sm:w-auto px-0 sm:px-3 text-xs shadow-sm shrink-0 flex items-center justify-center"
          >
            <RefreshCw className="h-3.5 w-3.5 sm:mr-1.5" />
            <span className="hidden sm:inline">Reload Nginx</span>
          </Button>

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* User Profile & Sign Out */}
          <div className="hidden sm:flex items-center pl-2 border-l border-border space-x-2">
            <div className="hidden xl:flex flex-col text-right">
              <span className="text-xs font-semibold text-foreground">{user?.name || 'Admin'}</span>
              <span className="text-[10px] text-muted-foreground">{user?.email || 'admin@masteracademy.lk'}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              title="Sign Out"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer (Sheet) for PWA Standalone Mode */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" onClose={() => setMobileMenuOpen(false)}>
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div className="flex items-center space-x-3">
                <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
                  <Server className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-foreground">NginxPulse</h4>
                  <p className="text-[10px] text-muted-foreground">PWA Admin Console</p>
                </div>
              </div>
              <ThemeToggle />
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-primary/15 text-primary font-bold border border-primary/20'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`h-4 w-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span>{item.name}</span>
                    </div>
                    {item.badge && (
                      <Badge variant="secondary" className="text-[9px] py-0 px-1.5">
                        {item.badge}
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-border space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleTestConfig();
                }}
                disabled={testing}
                className="text-xs w-full"
              >
                <Terminal className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                <span>Test Syntax</span>
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleReloadNginx();
                }}
                disabled={reloading}
                className="text-xs w-full"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                <span>Reload</span>
              </Button>
            </div>

            {canInstallPwa && (
              <Button
                variant="gradient"
                size="sm"
                className="w-full text-xs"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleInstallClick();
                }}
              >
                <Download className="h-3.5 w-3.5 mr-2" />
                <span>Install Mobile PWA</span>
              </Button>
            )}

            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2">
              <span>{user?.name || 'Administrator'}</span>
              <button onClick={handleLogout} className="text-destructive font-semibold hover:underline">
                Sign Out
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <Toast
          message={toastMessage.text}
          isError={toastMessage.isError}
          onClose={() => setToastMessage(null)}
        />
      )}

      {/* Syntax Test Result Dialog */}
      <Dialog open={showTestModal} onOpenChange={setShowTestModal}>
        <DialogContent onClose={() => setShowTestModal(false)} className="max-w-xl">
          <DialogHeader>
            <div className="flex items-center space-x-2">
              {testResult?.success ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-destructive" />
              )}
              <DialogTitle>Nginx Configuration Syntax Test</DialogTitle>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div
              className={`p-3 rounded-xl border flex items-center space-x-3 ${
                testResult?.success
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}
            >
              <span className="text-xs font-semibold">
                {testResult?.success
                  ? 'All configuration files passed syntax check successfully!'
                  : 'Syntax errors detected in configuration files! Please review before reloading.'}
              </span>
            </div>

            <div className="bg-background/90 p-4 rounded-xl border border-border font-mono text-xs text-foreground/90 whitespace-pre-wrap overflow-x-auto max-h-60">
              {testResult?.output || 'No output produced'}
            </div>
          </div>

          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => setShowTestModal(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
