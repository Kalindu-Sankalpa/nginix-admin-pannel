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
  Power, 
  ShieldCheck, 
  Zap, 
  CheckCircle2, 
  AlertCircle,
  Layers,
  ArrowRightLeft,
  Download
} from 'lucide-react';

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
    const matchesSearch = h.name.toLowerCase().includes(search.toLowerCase()) || 
      (Array.isArray(h.domain_names) && h.domain_names.some(d => d.toLowerCase().includes(search.toLowerCase())));
    const matchesType = typeFilter === 'all' || h.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar onRefreshData={fetchHosts} />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <Globe className="h-6 w-6 text-cyan-400" />
                <span>Nginx Virtual Hosts & Reverse Proxies</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Manage server blocks, domain routing, WebSockets, and SSL certificates
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              >
                <Download className="h-4 w-4 text-cyan-400" />
                <span>Import Existing Config</span>
              </button>

              <button
                onClick={() => {
                  setSelectedHost(null);
                  setIsModalOpen(true);
                }}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-950/40 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>Create Proxy Host</span>
              </button>
            </div>
          </div>


          {/* Filters Bar */}
          <div className="p-4 rounded-2xl bg-[#0f172a] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search by host name or domain..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full bg-[#090d16] border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {/* Type Filters */}
            <div className="flex items-center space-x-2">
              {[
                { id: 'all', label: 'All Types' },
                { id: 'proxy', label: 'Reverse Proxy' },
                { id: 'static', label: 'Static Site' },
                { id: 'redirect', label: 'Redirect' },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setTypeFilter(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    typeFilter === t.id
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Hosts Table */}
          <div className="rounded-2xl bg-[#0f172a] border border-slate-800 overflow-hidden shadow-xl">
            {loading ? (
              <div className="p-12 text-center text-slate-500 text-xs">Loading virtual hosts...</div>
            ) : filteredHosts.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs space-y-2">
                <Globe className="h-8 w-8 mx-auto text-slate-600" />
                <p>No hosts matching your search.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-[#0c1220] text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                    <tr>
                      <th className="px-5 py-3.5">Host Name</th>
                      <th className="px-5 py-3.5">Domain Names</th>
                      <th className="px-5 py-3.5">Type & Target</th>
                      <th className="px-5 py-3.5">SSL / Security</th>
                      <th className="px-5 py-3.5">Features</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredHosts.map(h => (
                      <tr key={h.id} className="hover:bg-slate-800/30 transition">
                        {/* Name */}
                        <td className="px-5 py-4 font-bold text-slate-100">
                          <div>
                            <span>{h.name}</span>
                            <span className="block text-[10px] text-slate-500 font-normal">
                              Max Body: {h.client_max_body_size}
                            </span>
                          </div>
                        </td>

                        {/* Domains */}
                        <td className="px-5 py-4">
                          <div className="space-y-1">
                            {h.domain_names.map((d, i) => (
                              <a
                                key={i}
                                href={`http://${d}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-cyan-400 hover:underline flex items-center space-x-1"
                              >
                                <span>{d}</span>
                                <ExternalLink className="h-3 w-3 text-slate-500" />
                              </a>
                            ))}
                          </div>
                        </td>

                        {/* Type & Target */}
                        <td className="px-5 py-4">
                          {h.type === 'proxy' && (
                            <div>
                              <span className="text-emerald-400 font-semibold">Reverse Proxy</span>
                              <span className="block font-mono text-slate-400 text-[11px]">
                                {h.forward_scheme}://{h.forward_host}:{h.forward_port}
                              </span>
                            </div>
                          )}
                          {h.type === 'static' && (
                            <div>
                              <span className="text-amber-400 font-semibold">Static Web</span>
                              <span className="block font-mono text-slate-400 text-[11px] truncate max-w-[140px]">
                                {h.static_path}
                              </span>
                            </div>
                          )}
                          {h.type === 'redirect' && (
                            <div>
                              <span className="text-purple-400 font-semibold">Redirect ({h.redirect_code})</span>
                              <span className="block font-mono text-slate-400 text-[11px] truncate max-w-[140px]">
                                {h.redirect_url}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* SSL */}
                        <td className="px-5 py-4">
                          {h.ssl_enabled ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center space-x-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                <ShieldCheck className="h-3 w-3" />
                                <span>HTTPS Active</span>
                              </span>
                              {h.ssl_forced && (
                                <span className="block text-[9px] text-slate-400">Force SSL ON</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-500">HTTP Only</span>
                          )}
                        </td>

                        {/* Features */}
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1">
                            {h.websocket_support && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                WS
                              </span>
                            )}
                            {h.basic_auth_enabled && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                                Auth
                              </span>
                            )}
                            {h.rate_limit_enabled && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
                                Rate
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-5 py-4">
                          {h.enabled ? (
                            <span className="text-[11px] font-semibold text-emerald-400 flex items-center space-x-1.5">
                              <span className="h-2 w-2 rounded-full bg-emerald-400"></span>
                              <span>Enabled</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500 flex items-center space-x-1.5">
                              <span className="h-2 w-2 rounded-full bg-slate-600"></span>
                              <span>Disabled</span>
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => handleToggle(h.id)}
                              title={h.enabled ? 'Disable Host' : 'Enable Host'}
                              className={`p-1.5 rounded-lg border transition ${
                                h.enabled
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-rose-500/10 hover:text-rose-400 hover:border-rose-500/20'
                                  : 'bg-slate-800 text-slate-500 border-slate-700 hover:text-emerald-400'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                setSelectedHost(h);
                                setIsModalOpen(true);
                              }}
                              title="Edit Host Configuration"
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => handleDelete(h.id, h.name)}
                              title="Delete Host"
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-800 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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

