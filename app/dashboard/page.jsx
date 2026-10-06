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
  CheckCircle2, 
  ExternalLink, 
  Sparkles,
  ArrowRight,
  History,
  Download,
  FolderOpen,
  ArrowRightLeft
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';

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
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar onRefreshData={loadData} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
          {/* Header & Quick Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <span>Nginx Control Dashboard</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Visual reverse proxy orchestrator & VPS application deployments
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsImportModalOpen(true)}
                className="text-xs h-9"
              >
                <Download className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                <span>Import</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSslModalOpen(true)}
                className="text-xs h-9"
              >
                <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                <span>Add SSL</span>
              </Button>

              <Button
                variant="gradient"
                size="sm"
                onClick={() => {
                  setSelectedHostForEdit(null);
                  setPrefillApp(null);
                  setIsHostModalOpen(true);
                }}
                className="text-xs font-bold h-9"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                <span>Create Host</span>
              </Button>
            </div>
          </div>

          {/* Metric Status Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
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
              subtitle={`${hosts.filter(h => h.enabled).length} Active Blocks`}
              icon={Globe}
              color="zinc"
              badge={`${hosts.filter(h => h.ssl_enabled).length} SSL`}
            />

            <StatusCard
              title="VPS Ports"
              value={processes?.listeningPorts?.length || 0}
              subtitle={`${processes?.pm2Processes?.length || 0} PM2 Apps`}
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
            <Card className="border-primary/30 bg-primary/5 shadow-md">
              <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary shrink-0">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      {processes.recommendedApps.length} Unproxied Service(s) Detected on VPS
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Found active app on port :{processes.recommendedApps[0].port}. Map a domain with zero downtime.
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="gradient"
                  onClick={() => handle1ClickDeploy(processes.recommendedApps[0])}
                  className="text-xs font-bold whitespace-nowrap"
                >
                  <span>Deploy :{processes.recommendedApps[0].port} Now</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Main Grid: Hosts & Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Active Hosts List (2 cols on desktop) */}
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Globe className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Active Hosts & Proxies ({hosts.length})
                  </h3>
                </div>
                <Link href="/hosts" className="text-xs text-primary hover:underline font-semibold">
                  View All Hosts →
                </Link>
              </div>

              {/* Mobile Card View (< md) */}
              <div className="block md:hidden space-y-2.5">
                {hosts.length === 0 ? (
                  <Card className="p-6 text-center text-xs text-muted-foreground">
                    No proxy hosts configured yet.
                  </Card>
                ) : (
                  hosts.slice(0, 5).map(h => (
                    <Card key={h.id} className="p-3.5 border-border bg-card/90 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="font-bold text-xs text-foreground truncate">{h.name}</span>
                          <Badge variant={h.type === 'static' ? 'secondary' : 'default'} className="text-[9px] py-0 shrink-0">
                            {h.type}
                          </Badge>
                        </div>
                        <Switch
                          className="shrink-0"
                          checked={h.enabled}
                          onCheckedChange={() => handleToggleHost(h.id)}
                        />
                      </div>

                      <div className="text-[11px] font-mono text-primary truncate">
                        {Array.isArray(h.domain_names) ? h.domain_names[0] : (typeof h.domain_names === 'string' ? JSON.parse(h.domain_names || '["localhost"]')[0] : 'localhost')}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/60 gap-2">
                        <span className="truncate min-w-0">Target: {h.type === 'proxy' ? `${h.forward_host}:${h.forward_port}` : h.type === 'static' ? 'Static Files' : 'Redirect'}</span>
                        <Badge variant={h.ssl_enabled ? 'success' : 'outline'} className="text-[9px] py-0 shrink-0">
                          {h.ssl_enabled ? 'SSL' : 'No SSL'}
                        </Badge>
                      </div>
                    </Card>
                  ))
                )}
              </div>

              {/* Desktop Table View (>= md) */}
              <Card className="hidden md:block border-border bg-card/90 shadow-xl overflow-hidden">
                {hosts.length === 0 ? (
                  <p className="p-8 text-center text-xs text-muted-foreground">
                    No proxy hosts configured yet. Click 'Create Host' to get started!
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Host Name</TableHead>
                        <TableHead>Domain</TableHead>
                        <TableHead>Target</TableHead>
                        <TableHead>SSL</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Active</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {hosts.slice(0, 5).map(h => {
                        const domain = Array.isArray(h.domain_names) ? h.domain_names[0] : (typeof h.domain_names === 'string' ? JSON.parse(h.domain_names || '["localhost"]')[0] : 'localhost');
                        return (
                          <TableRow key={h.id}>
                            <TableCell className="font-bold text-foreground">{h.name}</TableCell>
                            <TableCell className="font-mono text-primary text-xs">
                              <a
                                href={`${h.ssl_enabled ? 'https' : 'http'}://${domain}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center space-x-1 hover:underline"
                              >
                                <span>{domain}</span>
                                <ExternalLink className="h-3 w-3 ml-0.5 opacity-70" />
                              </a>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground font-mono">
                              {h.type === 'proxy' ? `${h.forward_scheme}://${h.forward_host}:${h.forward_port}` : h.type === 'static' ? 'Static Files' : 'Redirect'}
                            </TableCell>
                            <TableCell>
                              <Badge variant={h.ssl_enabled ? 'success' : 'outline'} className="text-[10px]">
                                {h.ssl_enabled ? 'HTTPS' : 'HTTP Only'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={h.enabled ? 'default' : 'secondary'} className="text-[10px]">
                                {h.enabled ? 'Enabled' : 'Disabled'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Switch
                                checked={h.enabled}
                                onCheckedChange={() => handleToggleHost(h.id)}
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </div>

            {/* Right: Recent Activity Log */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <History className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Recent Activity
                  </h3>
                </div>
              </div>

              <Card className="border-border bg-card/90 shadow-xl p-4">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">No recent audit logs.</p>
                ) : (
                  <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                    {auditLogs.slice(0, 7).map((log, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-muted/20 border border-border/80 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground text-[11px] capitalize">{log.action.replace('_', ' ')}</span>
                          <span className="text-[10px] text-muted-foreground">{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-snug">{log.details || log.user_email}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </main>
      </div>

      {/* Re-engineered Modals */}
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
