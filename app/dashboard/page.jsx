'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import StatusCard from '@/components/StatusCard';
import HostModal from '@/components/HostModal';
import SslModal from '@/components/SslModal';
import ImportHostModal from '@/components/ImportHostModal';
import { 
  Server, 
  Globe, 
  ShieldCheck, 
  Cpu, 
  Plus, 
  RefreshCw, 
  Terminal, 
  CheckCircle2, 
  AlertTriangle, 
  ExternalLink, 
  Power,
  Sparkles,
  ArrowRight,
  Activity,
  History,
  Download
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const [nginxStatus, setNginxStatus] = useState(null);
  const [hosts, setHosts] = useState([]);
  const [processes, setProcesses] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [isSslModalOpen, setIsSslModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedHostForEdit, setSelectedHostForEdit] = useState(null);
  const [prefillApp, setPrefillApp] = useState(null);


  const loadData = async () => {
    try {
      const [resStatus, resHosts, resProc, resSettings] = await Promise.all([
        fetch('/api/nginx/status'),
        fetch('/api/hosts'),
        fetch('/api/processes'),
        fetch('/api/settings')
      ]);

      if (resStatus.ok) setNginxStatus(await resStatus.json());
      if (resHosts.ok) {
        const hData = await resHosts.json();
        setHosts(hData.hosts || []);
      }
      if (resProc.ok) setProcesses(await resProc.json());
      if (resSettings.ok) {
        const sData = await resSettings.json();
        setAuditLogs(sData.auditLogs || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 12000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleHost = async (hostId) => {
    try {
      const res = await fetch(`/api/hosts/${hostId}/toggle`, { method: 'POST' });
      if (res.ok) {
        loadData();
      }
    } catch (e) {}
  };

  const handle1ClickDeploy = (app) => {
    setPrefillApp(app);
    setSelectedHostForEdit(null);
    setIsHostModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar onRefreshData={loadData} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-8 max-w-7xl">
          {/* Welcome Banner & Quick Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <span>Nginx Control Dashboard</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Visual VPS proxy manager & zero-downtime Nginx orchestrator
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="flex items-center space-x-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              >
                <Download className="h-4 w-4 text-cyan-400" />
                <span>Import Existing</span>
              </button>

              <button
                onClick={() => {
                  setSelectedHostForEdit(null);
                  setPrefillApp(null);
                  setIsHostModalOpen(true);
                }}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-950/40 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>Create Proxy Host</span>
              </button>

              <button
                onClick={() => setIsSslModalOpen(true)}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700/80 transition"
              >
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                <span>Add SSL</span>
              </button>
            </div>
          </div>


          {/* Metric Status Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatusCard
              title="Nginx Daemon"
              value={nginxStatus?.isRunning ? 'Running' : 'Stopped'}
              subtitle={nginxStatus?.version || 'Detecting...'}
              icon={Server}
              color={nginxStatus?.isRunning ? 'emerald' : 'rose'}
              badge={nginxStatus?.isSimulated ? 'Dev Sandbox' : `${nginxStatus?.activeWorkers || 1} Workers`}
            />

            <StatusCard
              title="Configured Hosts"
              value={hosts.length}
              subtitle={`${hosts.filter(h => h.enabled).length} Active Server Blocks`}
              icon={Globe}
              color="cyan"
              badge={`${hosts.filter(h => h.ssl_enabled).length} SSL`}
            />

            <StatusCard
              title="Discovered Ports"
              value={processes?.listeningPorts?.length || 0}
              subtitle={`${processes?.pm2Processes?.length || 0} Active PM2 Apps`}
              icon={Cpu}
              color="purple"
              badge="Auto-Detect"
            />

            <StatusCard
              title="SSL Certificates"
              value={nginxStatus?.sslCount || 0}
              subtitle="Let's Encrypt / Custom"
              icon={ShieldCheck}
              color="amber"
              badge="TLS v1.3"
            />
          </div>

          {/* 1-Click Recommendation Banner */}
          {processes?.recommendedApps && processes.recommendedApps.length > 0 && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-950/40 to-slate-900 border border-cyan-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-100">
                    {processes.recommendedApps.length} Unproxied Application(s) Detected on VPS
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Found active service on port :{processes.recommendedApps[0].port}. Deploy with Nginx in 1 click!
                  </p>
                </div>
              </div>

              <button
                onClick={() => handle1ClickDeploy(processes.recommendedApps[0])}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition active:scale-95"
              >
                <span>Deploy :{processes.recommendedApps[0].port} Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Main Content Grid: Hosts Table & Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Active Proxy Hosts Table */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Globe className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Active Hosts & Proxies ({hosts.length})
                  </h3>
                </div>
                <Link href="/hosts" className="text-xs text-cyan-400 hover:text-cyan-300 font-medium">
                  View All →
                </Link>
              </div>

              <div className="rounded-2xl bg-[#0f172a] border border-slate-800 overflow-hidden shadow-xl">
                {hosts.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No proxy hosts configured yet. Click 'Create Proxy Host' to get started!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-[#0c1220] text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-3">Host Name</th>
                          <th className="px-4 py-3">Domain</th>
                          <th className="px-4 py-3">Target</th>
                          <th className="px-4 py-3">SSL</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Toggle</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {hosts.slice(0, 5).map((h) => (
                          <tr key={h.id} className="hover:bg-slate-800/30 transition">
                            <td className="px-4 py-3.5 font-bold text-slate-100 flex items-center space-x-2">
                              <span className="truncate max-w-[140px]">{h.name}</span>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-cyan-400">
                              <a
                                href={`http://${h.domain_names[0]}`}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:underline flex items-center space-x-1"
                              >
                                <span className="truncate max-w-[130px]">{h.domain_names[0]}</span>
                                <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                              </a>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-slate-400">
                              {h.type === 'proxy' && `:${h.forward_port}`}
                              {h.type === 'static' && 'Static Folder'}
                              {h.type === 'redirect' && '301 Redirect'}
                            </td>
                            <td className="px-4 py-3.5">
                              {h.ssl_enabled ? (
                                <span className="inline-flex items-center space-x-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                  <ShieldCheck className="h-3 w-3" />
                                  <span>HTTPS</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-500">HTTP</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {h.enabled ? (
                                <span className="text-[11px] font-semibold text-emerald-400 flex items-center space-x-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                                  <span>Live</span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-500 flex items-center space-x-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-600"></span>
                                  <span>Disabled</span>
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                onClick={() => handleToggleHost(h.id)}
                                title={h.enabled ? 'Disable Host' : 'Enable Host'}
                                className={`p-1.5 rounded-lg border transition ${
                                  h.enabled
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-rose-500/10 hover:text-rose-400 hover:border-rose-500/20'
                                    : 'bg-slate-800 text-slate-500 border-slate-700 hover:text-emerald-400'
                                }`}
                              >
                                <Power className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Recent Audit Log & Activity */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <History className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Recent Server Actions</h3>
              </div>

              <div className="p-4 rounded-2xl bg-[#0f172a] border border-slate-800 space-y-3">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No recent activity logs.</p>
                ) : (
                  auditLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200 capitalize">{log.action.replace(/_/g, ' ')}</span>
                        <span className="text-[10px] text-slate-500">{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{log.details}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Modals */}
      <HostModal
        isOpen={isHostModalOpen}
        onClose={() => {
          setIsHostModalOpen(false);
          setSelectedHostForEdit(null);
          setPrefillApp(null);
        }}
        onSave={() => loadData()}
        host={selectedHostForEdit}
        prefillData={prefillApp}
      />

      <SslModal
        isOpen={isSslModalOpen}
        onClose={() => setIsSslModalOpen(false)}
        onCertIssued={() => loadData()}
      />

      <ImportHostModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={() => loadData()}
      />
    </div>
  );
}

