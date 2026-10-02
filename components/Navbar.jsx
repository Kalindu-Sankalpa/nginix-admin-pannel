'use client';

import React, { useState, useEffect } from 'react';
import { 
  Server, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Play, 
  LogOut, 
  User, 
  Terminal, 
  Activity,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function Navbar({ onRefreshData }) {
  const router = useRouter();
  const [nginxStatus, setNginxStatus] = useState({ isRunning: true, version: 'nginx/1.24', isSimulated: false });
  const [user, setUser] = useState(null);
  const [testing, setTesting] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [showTestModal, setShowTestModal] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/nginx/status');
      if (res.ok) {
        const data = await res.json();
        setNginxStatus(data);
      }
    } catch (e) {}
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
    fetchUser();
    fetchStatus();
    const interval = setInterval(fetchStatus, 8000);
    return () => clearInterval(interval);
  }, []);

  const showToast = (msg, isError = false) => {
    setToastMessage({ text: msg, isError });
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

  return (
    <>
      <header className="h-16 border-b border-slate-800/80 bg-[#0d1322]/90 backdrop-blur-md sticky top-0 z-40 px-4 md:px-6 flex items-center justify-between">
        {/* Left: Brand / Title */}
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-teal-400 p-[1px] shadow-lg shadow-cyan-500/20">
            <div className="h-full w-full bg-[#0d1322] rounded-[11px] flex items-center justify-center">
              <Server className="h-5 w-5 text-cyan-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-cyan-300 bg-clip-text text-transparent">
                NginxPulse
              </span>
              <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                VPS Master
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">Automated Reverse Proxy & Web Server Controller</p>
          </div>
        </div>

        {/* Right: Actions & User */}
        <div className="flex items-center space-x-2 md:space-x-4">
          {/* Nginx Live Status Badge */}
          <div className="hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
            <span className="relative flex h-2.5 w-2.5">
              {nginxStatus.isRunning ? (
                <>
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </>
              ) : (
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
              )}
            </span>
            <span className="font-medium text-slate-300">
              {nginxStatus.isRunning ? 'Nginx Active' : 'Nginx Stopped'}
            </span>
            {nginxStatus.isSimulated && (
              <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                Dev Mode
              </span>
            )}
          </div>

          {/* Quick Action: Test Config */}
          <button
            onClick={handleTestConfig}
            disabled={testing}
            title="Test Nginx Configuration (nginx -t)"
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white border border-slate-700/60 text-xs font-medium transition active:scale-95 disabled:opacity-50"
          >
            <Terminal className={`h-3.5 w-3.5 ${testing ? 'animate-pulse text-cyan-400' : 'text-slate-400'}`} />
            <span className="hidden md:inline">{testing ? 'Testing...' : 'Test Syntax'}</span>
          </button>

          {/* Quick Action: Reload Nginx */}
          <button
            onClick={handleReloadNginx}
            disabled={reloading}
            title="Graceful Zero-Downtime Reload (systemctl reload nginx)"
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 text-xs font-semibold transition active:scale-95 disabled:opacity-50 shadow-sm shadow-cyan-950"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reloading ? 'animate-spin' : ''}`} />
            <span>{reloading ? 'Reloading...' : 'Reload Nginx'}</span>
          </button>

          {/* User Profile & Logout */}
          <div className="flex items-center pl-2 border-l border-slate-800 space-x-2">
            <div className="hidden lg:flex flex-col text-right">
              <span className="text-xs font-semibold text-slate-200">{user?.name || 'Admin'}</span>
              <span className="text-[10px] text-slate-400">{user?.email || 'admin@masteracademy.lk'}</span>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-lg bg-slate-800/60 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/30 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center space-x-2 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md transition-all duration-300 ${
          toastMessage.isError 
            ? 'bg-rose-950/90 text-rose-200 border-rose-800' 
            : 'bg-emerald-950/90 text-emerald-200 border-emerald-800'
        }`}>
          {toastMessage.isError ? (
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-medium">{toastMessage.text}</span>
        </div>
      )}

      {/* Syntax Test Result Modal */}
      {showTestModal && testResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-xl bg-[#0f172a] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/60">
              <div className="flex items-center space-x-2">
                {testResult.success ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-rose-400" />
                )}
                <h3 className="font-semibold text-slate-100 text-sm">
                  Nginx Configuration Syntax Test Result
                </h3>
              </div>
              <button 
                onClick={() => setShowTestModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>
            
            <div className="p-5 space-y-4">
              <div className={`p-3 rounded-xl border flex items-center space-x-3 ${
                testResult.success 
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' 
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}>
                <span className="text-xs font-semibold">
                  {testResult.success 
                    ? 'All configuration files passed syntax check successfully!' 
                    : 'Syntax errors detected in configuration files! Please review before reloading.'}
                </span>
              </div>

              <div className="bg-[#080d1a] p-4 rounded-xl border border-slate-800 font-mono text-xs text-slate-300 whitespace-pre-wrap overflow-x-auto max-h-60">
                {testResult.output || 'No output produced'}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/40 flex justify-end">
              <button
                onClick={() => setShowTestModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
