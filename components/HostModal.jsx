'use client';

import React, { useState, useEffect } from 'react';
import { parseNginxConfig } from '@/lib/nginx-parser';
import { 
  Globe, 
  ShieldCheck, 

  Layers, 
  Settings2, 
  Plus, 
  Trash2, 
  AlertCircle, 
  Check, 
  Zap, 
  Lock, 
  Server,
  FolderOpen,
  ArrowRightLeft,
  Sparkles,
  ClipboardPaste
} from 'lucide-react';

export default function HostModal({ isOpen, onClose, onSave, host = null, prefillData = null }) {
  const [activeTab, setActiveTab] = useState('routing');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteConfigText, setPasteConfigText] = useState('');


  // Form state
  const [formData, setFormData] = useState({
    name: '',
    domain_names: '',
    type: 'proxy',
    enabled: true,
    forward_scheme: 'http',
    forward_host: '127.0.0.1',
    forward_port: 3000,
    static_path: '/var/www/html',
    spa_mode: true,
    redirect_url: 'https://',
    redirect_code: 301,
    websocket_support: true,
    ssl_enabled: false,
    ssl_forced: false,
    ssl_certificate_id: '',
    hsts_enabled: false,
    http2_enabled: true,
    client_max_body_size: '50M',
    custom_locations: [],
    custom_nginx_config: '',
    basic_auth_enabled: false,
    basic_auth_user: '',
    basic_auth_pass: '',
    ip_whitelist: '',
    rate_limit_enabled: false,
    rate_limit_rate: '10r/s',
    rate_limit_burst: 20
  });

  useEffect(() => {
    // Fetch available SSL certificates
    const fetchCerts = async () => {
      try {
        const res = await fetch('/api/ssl');
        if (res.ok) {
          const data = await res.json();
          setCertificates(data.certificates || []);
        }
      } catch (e) {}
    };
    fetchCerts();
  }, []);

  useEffect(() => {
    if (host) {
      const domains = Array.isArray(host.domain_names) 
        ? host.domain_names.join(', ') 
        : host.domain_names;

      let locations = [];
      try {
        locations = typeof host.custom_locations === 'string' 
          ? JSON.parse(host.custom_locations) 
          : (host.custom_locations || []);
      } catch (e) {
        locations = [];
      }

      setFormData({
        name: host.name || '',
        domain_names: domains || '',
        type: host.type || 'proxy',
        enabled: host.enabled !== false,
        forward_scheme: host.forward_scheme || 'http',
        forward_host: host.forward_host || '127.0.0.1',
        forward_port: host.forward_port || 3000,
        static_path: host.static_path || '/var/www/html',
        spa_mode: host.spa_mode !== false,
        redirect_url: host.redirect_url || 'https://',
        redirect_code: host.redirect_code || 301,
        websocket_support: host.websocket_support !== false,
        ssl_enabled: Boolean(host.ssl_enabled),
        ssl_forced: Boolean(host.ssl_forced),
        ssl_certificate_id: host.ssl_certificate_id || '',
        hsts_enabled: Boolean(host.hsts_enabled),
        http2_enabled: host.http2_enabled !== false,
        client_max_body_size: host.client_max_body_size || '50M',
        custom_locations: locations,
        custom_nginx_config: host.custom_nginx_config || '',
        basic_auth_enabled: Boolean(host.basic_auth_enabled),
        basic_auth_user: host.basic_auth_user || '',
        basic_auth_pass: host.basic_auth_pass || '',
        ip_whitelist: host.ip_whitelist || '',
        rate_limit_enabled: Boolean(host.rate_limit_enabled),
        rate_limit_rate: host.rate_limit_rate || '10r/s',
        rate_limit_burst: host.rate_limit_burst || 20
      });
    } else if (prefillData) {
      setFormData(prev => ({
        ...prev,
        name: prefillData.name || '',
        domain_names: prefillData.domain || prefillData.suggestedDomain || '',
        forward_port: prefillData.port || 3000,
        type: 'proxy'
      }));
    } else {
      // Reset form
      setFormData({
        name: '',
        domain_names: '',
        type: 'proxy',
        enabled: true,
        forward_scheme: 'http',
        forward_host: '127.0.0.1',
        forward_port: 3000,
        static_path: '/var/www/html',
        spa_mode: true,
        redirect_url: 'https://',
        redirect_code: 301,
        websocket_support: true,
        ssl_enabled: false,
        ssl_forced: false,
        ssl_certificate_id: '',
        hsts_enabled: false,
        http2_enabled: true,
        client_max_body_size: '50M',
        custom_locations: [],
        custom_nginx_config: '',
        basic_auth_enabled: false,
        basic_auth_user: '',
        basic_auth_pass: '',
        ip_whitelist: '',
        rate_limit_enabled: false,
        rate_limit_rate: '10r/s',
        rate_limit_burst: 20
      });
    }
    setError(null);
    setActiveTab('routing');
  }, [host, prefillData, isOpen]);

  const handleAddAliasLocation = () => {
    setFormData(prev => ({
      ...prev,
      custom_locations: [
        ...prev.custom_locations,
        { 
          path: '/review-quiz/', 
          type: 'alias', 
          alias_path: `${prev.static_path || '/home/kosuke/al-ict-quiz'}/review-quiz/`, 
          php_enabled: true, 
          php_socket: 'unix:/var/run/php/php8.4-fpm.sock' 
        }
      ]
    }));
  };

  const handleAddProxyLocation = () => {
    setFormData(prev => ({
      ...prev,
      custom_locations: [
        ...prev.custom_locations,
        { 
          path: '/api', 
          type: 'proxy', 
          forward_scheme: 'http', 
          forward_host: '127.0.0.1', 
          forward_port: 5000 
        }
      ]
    }));
  };


  const handleRemoveLocation = (index) => {
    setFormData(prev => ({
      ...prev,
      custom_locations: prev.custom_locations.filter((_, i) => i !== index)
    }));
  };

  const handleLocationChange = (index, field, value) => {
    setFormData(prev => {
      const updated = [...prev.custom_locations];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, custom_locations: updated };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Parse domain names into array
    const domains = formData.domain_names
      .split(/[\s,]+/)
      .map(d => d.trim().toLowerCase())
      .filter(Boolean);

    if (!formData.name.trim()) {
      setError('Please provide a descriptive Host Name');
      setLoading(false);
      return;
    }

    if (domains.length === 0) {
      setError('Please provide at least one domain name (e.g. quiz.masteracademy.lk)');
      setLoading(false);
      return;
    }

    const payload = {
      ...formData,
      domain_names: domains,
      custom_locations: JSON.stringify(formData.custom_locations)
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const url = host ? `/api/hosts/${host.id}` : '/api/hosts';
      const method = host ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save host configuration');
      }

      onSave(data.host);
      onClose();
    } catch (err) {
      if (err.name === 'AbortError') {
        setError('Request timed out while validating and applying Nginx configuration. Please check Nginx status on your server.');
      } else {
        setError(err.message || 'An unexpected error occurred while saving.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleApplyPastedConfig = (e) => {
    e.preventDefault();
    if (!pasteConfigText.trim()) return;
    try {
      const parsed = parseNginxConfig(pasteConfigText);
      setFormData(prev => ({
        ...prev,
        name: parsed.name || prev.name,
        domain_names: parsed.domain_names.join(', '),
        type: parsed.type,
        forward_scheme: parsed.forward_scheme,
        forward_host: parsed.forward_host,
        forward_port: parsed.forward_port,
        static_path: parsed.static_path,
        spa_mode: parsed.spa_mode,
        redirect_url: parsed.redirect_url,
        redirect_code: parsed.redirect_code,
        websocket_support: parsed.websocket_support,
        ssl_enabled: parsed.ssl_enabled,
        ssl_forced: parsed.ssl_forced,
        hsts_enabled: parsed.hsts_enabled,
        http2_enabled: parsed.http2_enabled,
        client_max_body_size: parsed.client_max_body_size,
        custom_nginx_config: parsed.custom_nginx_config || prev.custom_nginx_config,
        ip_whitelist: parsed.ip_whitelist,
        rate_limit_enabled: parsed.rate_limit_enabled,
        rate_limit_burst: parsed.rate_limit_burst
      }));
      setShowPasteModal(false);
      setPasteConfigText('');
    } catch (err) {
      setError('Failed to parse config: ' + err.message);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
    >
      <div className="w-full max-w-3xl bg-[#0f172a] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#0c1220] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {host ? `Edit Host: ${host.name}` : 'Create New Proxy / Host Block'}
              </h2>
              <p className="text-xs text-slate-400">Configure Nginx reverse proxy, domain routing & SSL certificate</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {!host && (
              <button
                type="button"
                onClick={() => setShowPasteModal(!showPasteModal)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Paste & Auto-Fill</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white text-lg font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Inline Paste Modal / Drawer */}
        {showPasteModal && (
          <div className="p-4 bg-slate-900 border-b border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300">📋 Paste Raw Nginx Configuration</span>
              <button onClick={() => setShowPasteModal(false)} className="text-slate-400 text-xs hover:text-white">Close</button>
            </div>
            <textarea
              rows={5}
              placeholder="server {&#10;    listen 80;&#10;    server_name alict.kosuke-sahashi.space;&#10;    root /home/kosuke/al-ict-quiz;&#10;    ...&#10;}"
              value={pasteConfigText}
              onChange={e => setPasteConfigText(e.target.value)}
              className="w-full bg-[#080d1a] border border-slate-700 rounded-xl p-3 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
            />
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-3 py-1 bg-slate-800 text-slate-300 rounded-lg text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyPastedConfig}
                className="px-4 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg text-xs transition"
              >
                Apply to Form
              </button>
            </div>
          </div>
        )}


        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-900/50 px-6 space-x-2 pt-2">
          {[
            { id: 'routing', label: 'Basic Routing', icon: Globe },
            { id: 'ssl', label: 'SSL & HTTPS', icon: ShieldCheck },
            { id: 'locations', label: 'Custom Paths', icon: Layers },
            { id: 'advanced', label: 'Security & Advanced', icon: Settings2 },
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition border-b-2 ${
                  active
                    ? 'border-cyan-400 text-cyan-300 bg-slate-800/40'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body / Tabs Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start space-x-3">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="font-mono whitespace-pre-wrap">{error}</div>
            </div>
          )}

          {/* TAB 1: BASIC ROUTING */}
          {activeTab === 'routing' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Host Friendly Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Master Academy Quiz App"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Host Type
                  </label>
                  <select
                    value={formData.type}
                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="proxy">⚡ Reverse Proxy (Node.js / PM2 / Python / Next.js)</option>
                    <option value="static">📁 Static Website (HTML / React / Vue build folder)</option>
                    <option value="redirect">↗️ Redirection (HTTP 301 / 302)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Domain Names * <span className="text-slate-400 font-normal">(comma or space separated)</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. quiz.masteracademy.lk, www.quiz.masteracademy.lk"
                  value={formData.domain_names}
                  onChange={e => setFormData({ ...formData, domain_names: e.target.value })}
                  className="w-full bg-[#090d16] border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>

              {/* Type = Proxy */}
              {formData.type === 'proxy' && (
                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
                  <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold">
                    <Server className="h-4 w-4" />
                    <span>Upstream Destination (Local Port or Microservice)</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Scheme</label>
                      <select
                        value={formData.forward_scheme}
                        onChange={e => setFormData({ ...formData, forward_scheme: e.target.value })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                      >
                        <option value="http">http://</option>
                        <option value="https">https://</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Forward Host</label>
                      <input
                        type="text"
                        value={formData.forward_host}
                        onChange={e => setFormData({ ...formData, forward_host: e.target.value })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Forward Port</label>
                      <input
                        type="number"
                        placeholder="3000"
                        value={formData.forward_port}
                        onChange={e => setFormData({ ...formData, forward_port: Number(e.target.value) })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                    <div className="flex items-center space-x-2">
                      <Zap className="h-4 w-4 text-amber-400" />
                      <div>
                        <span className="text-xs font-medium text-slate-200">WebSockets Upgrade</span>
                        <p className="text-[10px] text-slate-400">Required for live quiz timers, Next.js HMR & socket.io</p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={formData.websocket_support}
                      onChange={e => setFormData({ ...formData, websocket_support: e.target.checked })}
                      className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-cyan-500 focus:ring-cyan-500"
                    />
                  </div>
                </div>
              )}

              {/* Type = Static */}
              {formData.type === 'static' && (
                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
                  <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold">
                    <FolderOpen className="h-4 w-4" />
                    <span>Static Web Root Directory</span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Absolute Directory Path</label>
                    <input
                      type="text"
                      placeholder="/var/www/master-academy/dist"
                      value={formData.static_path}
                      onChange={e => setFormData({ ...formData, static_path: e.target.value })}
                      className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
                    />
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                    <div>
                      <span className="text-xs font-medium text-slate-200">Single Page App (SPA) Routing Mode</span>
                      <p className="text-[10px] text-slate-400">Enables try_files fallback to /index.html for React / Vue</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formData.spa_mode}
                      onChange={e => setFormData({ ...formData, spa_mode: e.target.checked })}
                      className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-cyan-500 focus:ring-cyan-500"
                    />
                  </div>
                </div>
              )}

              {/* Type = Redirect */}
              {formData.type === 'redirect' && (
                <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
                  <div className="flex items-center space-x-2 text-cyan-400 text-xs font-semibold">
                    <ArrowRightLeft className="h-4 w-4" />
                    <span>Redirection Target</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Target URL</label>
                      <input
                        type="text"
                        placeholder="https://masteracademy.lk/new-portal"
                        value={formData.redirect_url}
                        onChange={e => setFormData({ ...formData, redirect_url: e.target.value })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">HTTP Redirect Code</label>
                      <select
                        value={formData.redirect_code}
                        onChange={e => setFormData({ ...formData, redirect_code: Number(e.target.value) })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                      >
                        <option value={301}>301 (Permanent Redirect)</option>
                        <option value={302}>302 (Temporary Redirect)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Upload Size & Active Toggle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Max Upload File Size (client_max_body_size)
                  </label>
                  <input
                    type="text"
                    placeholder="50M"
                    value={formData.client_max_body_size}
                    onChange={e => setFormData({ ...formData, client_max_body_size: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Allows student PDF slips, quiz attachments & papers</p>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div>
                    <span className="text-xs font-semibold text-slate-200">Host Enabled</span>
                    <p className="text-[10px] text-slate-400">Symlinks to Nginx sites-enabled</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={formData.enabled}
                    onChange={e => setFormData({ ...formData, enabled: e.target.checked })}
                    className="h-5 w-5 rounded bg-slate-900 border-slate-700 text-cyan-500 focus:ring-cyan-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SSL & HTTPS */}
          {activeTab === 'ssl' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                <div className="flex items-center space-x-3">
                  <ShieldCheck className="h-6 w-6 text-cyan-400" />
                  <div>
                    <span className="text-xs font-bold text-cyan-200">Enable SSL / HTTPS Encryption</span>
                    <p className="text-[11px] text-slate-300">Serves your application over secure port 443 with TLS</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={formData.ssl_enabled}
                  onChange={e => setFormData({ ...formData, ssl_enabled: e.target.checked })}
                  className="h-5 w-5 rounded bg-slate-900 border-slate-700 text-cyan-500 focus:ring-cyan-500"
                />
              </div>

              {formData.ssl_enabled && (
                <div className="space-y-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Select SSL Certificate
                    </label>
                    <select
                      value={formData.ssl_certificate_id}
                      onChange={e => setFormData({ ...formData, ssl_certificate_id: e.target.value })}
                      className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="">-- Choose an issued SSL certificate --</option>
                      {certificates.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.domain} ({c.provider}) — Expires: {c.expires_at ? new Date(c.expires_at).toLocaleDateString() : 'N/A'}
                        </option>
                      ))}
                    </select>
                    {certificates.length === 0 && (
                      <p className="text-[10px] text-amber-400 mt-1">
                        No certificates found. You can issue a Let's Encrypt certificate in the 'SSL Certificates' section.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                    <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-medium text-slate-200">Force HTTPS</span>
                        <p className="text-[10px] text-slate-400">Redirect port 80 to 443</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.ssl_forced}
                        onChange={e => setFormData({ ...formData, ssl_forced: e.target.checked })}
                        className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-cyan-500"
                      />
                    </div>

                    <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-medium text-slate-200">HTTP/2 Protocol</span>
                        <p className="text-[10px] text-slate-400">High speed multiplexing</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.http2_enabled}
                        onChange={e => setFormData({ ...formData, http2_enabled: e.target.checked })}
                        className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-cyan-500"
                      />
                    </div>

                    <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-medium text-slate-200">HSTS Strict Security</span>
                        <p className="text-[10px] text-slate-400">Strict-Transport-Security</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={formData.hsts_enabled}
                        onChange={e => setFormData({ ...formData, hsts_enabled: e.target.checked })}
                        className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-cyan-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CUSTOM PATHS */}
          {activeTab === 'locations' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-200">Custom Sub-Paths & Quiz Folders</span>
                  <p className="text-[10px] text-slate-400">Map quiz subpaths (e.g. /review-quiz/ or /topic-5-quiz/) to folders with PHP-FPM support</p>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleAddAliasLocation}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 text-xs font-semibold transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>➕ Add Quiz / Subfolder</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddProxyLocation}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>➕ Add Proxy Subpath</span>
                  </button>
                </div>
              </div>

              {formData.custom_locations.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-900/40 border border-dashed border-slate-800 text-slate-500 text-xs space-y-2">
                  <Layers className="h-6 w-6 mx-auto text-slate-600" />
                  <p>No custom subpaths defined yet.</p>
                  <p className="text-[11px] text-slate-400">
                    Click <strong>"➕ Add Quiz / Subfolder"</strong> above to map subdirectories like <code>/review-quiz/</code> or <code>/topic-5-quiz/</code>.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {formData.custom_locations.map((loc, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3 shadow-md">
                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-cyan-400">Path #{idx + 1}</span>
                          <select
                            value={loc.type || (loc.alias_path ? 'alias' : 'proxy')}
                            onChange={e => handleLocationChange(idx, 'type', e.target.value)}
                            className="bg-[#080d1a] border border-slate-700 rounded-lg px-2 py-0.5 text-[11px] text-slate-200"
                          >
                            <option value="alias">📁 Subfolder / PHP Quiz Alias</option>
                            <option value="proxy">⚡ Reverse Proxy to Port</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveLocation(idx)}
                          className="text-rose-400 hover:text-rose-300 p-1 rounded-lg hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Location Type = Alias / Subfolder */}
                      {(loc.type === 'alias' || (!loc.type && loc.alias_path)) ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                                Subpath URL (e.g. /review-quiz/ or /topic-5-quiz/)
                              </label>
                              <input
                                type="text"
                                placeholder="/review-quiz/"
                                value={loc.path}
                                onChange={e => handleLocationChange(idx, 'path', e.target.value)}
                                className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                                Target Local Directory (Alias)
                              </label>
                              <input
                                type="text"
                                placeholder="/home/kosuke/al-ict-quiz/review-quiz/"
                                value={loc.alias_path || ''}
                                onChange={e => handleLocationChange(idx, 'alias_path', e.target.value)}
                                className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                              />
                            </div>
                          </div>

                          <div className="p-3 rounded-lg bg-[#080d1a] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center space-x-2">
                              <input
                                type="checkbox"
                                checked={loc.php_enabled !== false}
                                onChange={e => handleLocationChange(idx, 'php_enabled', e.target.checked)}
                                className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-teal-500"
                              />
                              <span className="text-[11px] font-medium text-slate-300">
                                Enable PHP-FPM FastCGI Handler
                              </span>
                            </div>

                            {loc.php_enabled !== false && (
                              <div className="flex items-center space-x-1.5">
                                <span className="text-[10px] text-slate-500">Socket:</span>
                                <input
                                  type="text"
                                  placeholder="unix:/var/run/php/php8.4-fpm.sock"
                                  value={loc.php_socket || 'unix:/var/run/php/php8.4-fpm.sock'}
                                  onChange={e => handleLocationChange(idx, 'php_socket', e.target.value)}
                                  className="bg-[#0f172a] border border-slate-700 rounded px-2 py-0.5 text-[10px] text-slate-300 font-mono w-56"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        /* Location Type = Proxy */
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Path Prefix</label>
                            <input
                              type="text"
                              placeholder="/api"
                              value={loc.path}
                              onChange={e => handleLocationChange(idx, 'path', e.target.value)}
                              className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Target Host</label>
                            <input
                              type="text"
                              placeholder="127.0.0.1"
                              value={loc.forward_host || '127.0.0.1'}
                              onChange={e => handleLocationChange(idx, 'forward_host', e.target.value)}
                              className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Target Port</label>
                            <input
                              type="number"
                              placeholder="5000"
                              value={loc.forward_port || 5000}
                              onChange={e => handleLocationChange(idx, 'forward_port', Number(e.target.value))}
                              className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}


          {/* TAB 4: ADVANCED & SECURITY */}
          {activeTab === 'advanced' && (
            <div className="space-y-4">
              {/* Basic Auth */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Lock className="h-4 w-4 text-amber-400" />
                    <div>
                      <span className="text-xs font-semibold text-slate-200">HTTP Basic Authentication (Password Shield)</span>
                      <p className="text-[10px] text-slate-400">Require browser username & password before granting access</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formData.basic_auth_enabled}
                    onChange={e => setFormData({ ...formData, basic_auth_enabled: e.target.checked })}
                    className="h-4 w-4 rounded bg-slate-900 border-slate-700 text-cyan-500"
                  />
                </div>

                {formData.basic_auth_enabled && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Username</label>
                      <input
                        type="text"
                        placeholder="admin"
                        value={formData.basic_auth_user}
                        onChange={e => setFormData({ ...formData, basic_auth_user: e.target.value })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Password</label>
                      <input
                        type="password"
                        placeholder="••••••••"
                        value={formData.basic_auth_pass}
                        onChange={e => setFormData({ ...formData, basic_auth_pass: e.target.value })}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* IP Whitelist */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
                <span className="text-xs font-semibold text-slate-200">IP Whitelist / Access Filter</span>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.10, 203.0.113.5 (Leave empty to allow all)"
                  value={formData.ip_whitelist}
                  onChange={e => setFormData({ ...formData, ip_whitelist: e.target.value })}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                />
                <p className="text-[10px] text-slate-500">If specified, only requests matching these IPs will be permitted</p>
              </div>

              {/* Raw Custom Nginx Directives */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
                <span className="text-xs font-semibold text-slate-200">Advanced Custom Directives</span>
                <p className="text-[10px] text-slate-400">Raw Nginx syntax injected directly into the server block</p>
                <textarea
                  rows={4}
                  placeholder="# e.g. add_header X-Custom-Header 'MasterAcademy';"
                  value={formData.custom_nginx_config}
                  onChange={e => setFormData({ ...formData, custom_nginx_config: e.target.value })}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-lg p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 text-xs font-bold rounded-xl transition shadow-lg shadow-cyan-950/40 active:scale-95 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>{loading ? 'Applying to Nginx...' : (host ? 'Save & Reload' : 'Create & Deploy')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
