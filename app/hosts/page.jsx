'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import HostModal from '@/components/HostModal';
import ImportHostModal from '@/components/ImportHostModal';
import { 
  Globe, 
  Plus, 
  Search, 
  ExternalLink, 
  Edit3, 
  Trash2, 
  ShieldCheck, 
  Download,
  FolderOpen,
  ArrowRightLeft
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';

export default function HostsPage() {
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedHost, setSelectedHost] = useState(null);

  const fetchHosts = async () => {
    try {
      const res = await fetch('/api/hosts');
      if (res.ok) {
        const data = await res.json();
        setHosts(data.hosts || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHosts();
  }, []);

  const handleToggle = async (hostId) => {
    try {
      const res = await fetch(`/api/hosts/${hostId}/toggle`, { method: 'POST' });
      if (res.ok) {
        fetchHosts();
      }
    } catch (e) {}
  };

  const handleDelete = async (hostId, hostName) => {
    if (!confirm(`Are you sure you want to delete host '${hostName}'? This will remove the Nginx configuration file.`)) return;

    try {
      const res = await fetch(`/api/hosts/${hostId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchHosts();
      }
    } catch (e) {}
  };

  const filteredHosts = hosts.filter(h => {
    const domains = Array.isArray(h.domain_names) 
      ? h.domain_names 
      : (typeof h.domain_names === 'string' ? JSON.parse(h.domain_names || '[]') : []);

    const matchesSearch = 
      h.name.toLowerCase().includes(search.toLowerCase()) || 
      domains.some(d => d.toLowerCase().includes(search.toLowerCase()));

    const matchesType = typeFilter === 'all' || h.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar onRefreshData={fetchHosts} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <Globe className="h-6 w-6 text-primary" />
                <span>Nginx Virtual Hosts & Proxies</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Manage server blocks, domain routing, WebSockets, and SSL certificates
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsImportModalOpen(true)}
                className="text-xs h-9"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                <span>Import Conf</span>
              </Button>

              <Button
                variant="gradient"
                size="sm"
                onClick={() => {
                  setSelectedHost(null);
                  setIsModalOpen(true);
                }}
                className="text-xs font-bold h-9"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                <span>Create Host</span>
              </Button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-3" />
              <Input
                placeholder="Search by host name or domain..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10 text-xs h-10"
              />
            </div>

            <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: 'all', label: 'All' },
                { id: 'proxy', label: 'Reverse Proxy' },
                { id: 'static', label: 'Static SPA' },
                { id: 'redirect', label: 'Redirect' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-primary/15 text-primary border-primary/30 font-bold'
                      : 'bg-muted/30 text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Card View (< md) */}
          <div className="block md:hidden space-y-3">
            {loading ? (
              <p className="text-center py-12 text-xs text-muted-foreground animate-pulse">Loading hosts...</p>
            ) : filteredHosts.length === 0 ? (
              <Card className="p-8 text-center text-xs text-muted-foreground">
                No virtual hosts match your search criteria.
              </Card>
            ) : (
              filteredHosts.map(h => {
                const domains = Array.isArray(h.domain_names) 
                  ? h.domain_names 
                  : (typeof h.domain_names === 'string' ? JSON.parse(h.domain_names || '[]') : []);
                const primaryDomain = domains[0] || 'localhost';

                return (
                  <Card key={h.id} className="p-4 border-border bg-card/90 space-y-3 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="font-bold text-sm text-foreground truncate">{h.name}</span>
                        <Badge variant={h.type === 'static' ? 'secondary' : 'default'} className="text-[10px] py-0 shrink-0">
                          {h.type}
                        </Badge>
                      </div>
                      <Switch
                        className="shrink-0"
                        checked={h.enabled}
                        onCheckedChange={() => handleToggle(h.id)}
                      />
                    </div>

                    <div className="space-y-1">
                      <a
                        href={`${h.ssl_enabled ? 'https' : 'http'}://${primaryDomain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-mono text-primary flex items-center space-x-1 hover:underline"
                      >
                        <span className="truncate">{primaryDomain}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                      {domains.length > 1 && (
                        <p className="text-[10px] text-muted-foreground truncate">+{domains.length - 1} additional aliases</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/60 gap-2">
                      <span className="truncate min-w-0">{h.type === 'proxy' ? `Forward: ${h.forward_host}:${h.forward_port}` : h.type === 'static' ? 'Static Files' : 'Redirect'}</span>
                      <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
                        <Badge variant={h.ssl_enabled ? 'success' : 'outline'} className="text-[9px] py-0 shrink-0">
                          {h.ssl_enabled ? 'SSL' : 'HTTP'}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="min-h-[44px] min-w-[44px] h-10 w-10 text-muted-foreground hover:text-foreground shrink-0"
                          onClick={() => {
                            setSelectedHost(h);
                            setIsModalOpen(true);
                          }}
                          aria-label={`Edit host ${h.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="min-h-[44px] min-w-[44px] h-10 w-10 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => handleDelete(h.id, h.name)}
                          aria-label={`Delete host ${h.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          {/* Desktop Table View (>= md) */}
          <Card className="hidden md:block border-border bg-card/90 shadow-xl overflow-hidden">
            {loading ? (
              <p className="p-8 text-center text-xs text-muted-foreground animate-pulse">Loading hosts...</p>
            ) : filteredHosts.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                No virtual hosts match your search criteria.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Host Name</TableHead>
                    <TableHead>Domains</TableHead>
                    <TableHead>Type & Destination</TableHead>
                    <TableHead>SSL Status</TableHead>
                    <TableHead>Enabled</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHosts.map(h => {
                    const domains = Array.isArray(h.domain_names) 
                      ? h.domain_names 
                      : (typeof h.domain_names === 'string' ? JSON.parse(h.domain_names || '[]') : []);
                    const primaryDomain = domains[0] || 'localhost';

                    return (
                      <TableRow key={h.id}>
                        <TableCell className="font-bold text-foreground">
                          {h.name}
                        </TableCell>

                        <TableCell>
                          <a
                            href={`${h.ssl_enabled ? 'https' : 'http'}://${primaryDomain}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-mono text-primary inline-flex items-center space-x-1 hover:underline"
                          >
                            <span>{primaryDomain}</span>
                            <ExternalLink className="h-3 w-3 opacity-70" />
                          </a>
                          {domains.length > 1 && (
                            <p className="text-[10px] text-muted-foreground">+{domains.length - 1} aliases</p>
                          )}
                        </TableCell>

                        <TableCell className="text-xs font-mono text-muted-foreground">
                          <span className="font-semibold text-foreground uppercase text-[10px] mr-1">[{h.type}]</span>
                          {h.type === 'proxy' ? `${h.forward_scheme}://${h.forward_host}:${h.forward_port}` : h.type === 'static' ? h.static_path : h.redirect_url}
                        </TableCell>

                        <TableCell>
                          <Badge variant={h.ssl_enabled ? 'success' : 'outline'} className="text-[10px]">
                            {h.ssl_enabled ? (h.ssl_forced ? 'Force HTTPS' : 'SSL Active') : 'No SSL'}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <Switch
                            checked={h.enabled}
                            onCheckedChange={() => handleToggle(h.id)}
                          />
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => {
                                setSelectedHost(h);
                                setIsModalOpen(true);
                              }}
                              title="Edit Host"
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDelete(h.id, h.name)}
                              title="Delete Host"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </main>
      </div>

      <HostModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedHost(null);
        }}
        onSave={() => fetchHosts()}
        host={selectedHost}
      />

      <ImportHostModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={() => fetchHosts()}
      />
    </div>
  );
}
