'use client';

import React, { useState, useEffect } from 'react';
import { parseNginxConfig } from '@/lib/nginx-parser';
import { generateNginxConfig } from '@/lib/nginx-generator';
import { 
  Globe, 
  ShieldCheck, 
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
  ClipboardPaste,
  FileCode,
  X
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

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
    const fetchCerts = async () => {
      try {
        const res = await fetch('/api/ssl');
        if (res.ok) {
          const data = await res.json();
          setCertificates(data.certificates || []);
        }
      } catch (e) {}
    };
    if (isOpen) {
      fetchCerts();
    }
  }, [isOpen]);

  useEffect(() => {
    if (host) {
      let domains = '';
      if (Array.isArray(host.domain_names)) {
        domains = host.domain_names.join(', ');
      } else if (typeof host.domain_names === 'string') {
        try {
          const parsed = JSON.parse(host.domain_names);
          domains = Array.isArray(parsed) ? parsed.join(', ') : host.domain_names;
        } catch {
          domains = host.domain_names;
        }
      }

      let locations = [];
      try {
        locations = typeof host.custom_locations === 'string' 
          ? JSON.parse(host.custom_locations) 
          : (host.custom_locations || []);
      } catch (e) {
        locations = [];
      }

      const normalizedLocations = (Array.isArray(locations) ? locations : []).map(loc => ({
        path: loc.path || '/',
        type: loc.type || (loc.alias_path ? 'alias' : 'proxy'),
        alias_path: loc.alias_path || '',
        php_enabled: loc.php_enabled !== false,
        php_socket: loc.php_socket || 'unix:/var/run/php/php8.4-fpm.sock',
        proxy_pass: loc.proxy_pass || (loc.forward_host ? `${loc.forward_scheme || 'http'}://${loc.forward_host}:${loc.forward_port || 80}` : ''),
        websocket: Boolean(loc.websocket),
        custom_config: loc.custom_config || ''
      }));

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
        custom_locations: normalizedLocations,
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
        name: prefillData.name || 'VPS App',
        domain_names: prefillData.suggestedDomain || '',
        forward_port: prefillData.port || 3000,
        forward_host: '127.0.0.1',
        forward_scheme: 'http',
        type: 'proxy',
        websocket_support: true,
      }));
    } else {
      // Default clean state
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
    setActiveTab('routing');
    setError(null);
  }, [host, prefillData, isOpen]);

  const handleParseAndApply = () => {
    if (!pasteConfigText.trim()) return;
    try {
      const parsed = parseNginxConfig(pasteConfigText);
      setFormData(prev => ({
        ...prev,
        name: prev.name || (parsed.domain_names[0] ? `Imported: ${parsed.domain_names[0]}` : 'Imported Host'),
        domain_names: parsed.domain_names.join(', '),
        type: parsed.type || 'proxy',
        forward_scheme: parsed.forward_scheme || 'http',
        forward_host: parsed.forward_host || '127.0.0.1',
        forward_port: parsed.forward_port || 3000,
        static_path: parsed.static_path || '/var/www/html',
        redirect_url: parsed.redirect_url || 'https://',
        redirect_code: parsed.redirect_code || 301,
        websocket_support: parsed.websocket_support,
        ssl_enabled: parsed.ssl_enabled,
        http2_enabled: parsed.http2_enabled,
        client_max_body_size: parsed.client_max_body_size || '50M',
        custom_locations: (parsed.custom_locations || []).map(loc => ({
          path: loc.path || '/',
          type: loc.type || (loc.alias_path ? 'alias' : 'proxy'),
          alias_path: loc.alias_path || '',
          php_enabled: loc.php_enabled !== false,
          php_socket: loc.php_socket || 'unix:/var/run/php/php8.4-fpm.sock',
          proxy_pass: loc.proxy_pass || '',
          websocket: Boolean(loc.websocket),
          custom_config: loc.custom_config || ''
        })),
        custom_nginx_config: parsed.custom_nginx_config || ''
      }));
      setShowPasteModal(false);
      setPasteConfigText('');
    } catch (e) {
      alert('Failed to parse config: ' + e.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const domainsArray = formData.domain_names
        .split(',')
        .map(d => d.trim())
        .filter(Boolean);

      if (domainsArray.length === 0) {
        throw new Error('Please specify at least one domain name or IP (e.g. app.example.com)');
      }

      const payload = {
        ...formData,
        domain_names: domainsArray,
        forward_port: parseInt(formData.forward_port, 10) || 3000,
        ssl_certificate_id: formData.ssl_certificate_id ? parseInt(formData.ssl_certificate_id, 10) : null
      };

      const url = host ? `/api/hosts/${host.id}` : '/api/hosts';
      const method = host ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save host configuration');
      }

      onSave(data.host);
      onClose();
    } catch (err) {
      const msg = err.message || 'An error occurred';
      setError(msg);
      if (msg.toLowerCase().includes('domain') || msg.toLowerCase().includes('host') || msg.toLowerCase().includes('port') || msg.toLowerCase().includes('path')) {
        setActiveTab('routing');
      } else if (msg.toLowerCase().includes('ssl') || msg.toLowerCase().includes('certificate')) {
        setActiveTab('ssl');
      } else if (msg.toLowerCase().includes('rate') || msg.toLowerCase().includes('auth') || msg.toLowerCase().includes('whitelist')) {
        setActiveTab('advanced');
      }
    } finally {
      setLoading(false);
    }
  };

  const addLocation = () => {
    const isStatic = formData.type === 'static';
    setFormData(prev => ({
      ...prev,
      custom_locations: [
        ...prev.custom_locations,
        {
          path: isStatic ? '/new-quiz/' : '/api',
          type: isStatic ? 'alias' : 'proxy',
          alias_path: isStatic && formData.static_path ? `${formData.static_path.replace(/\/+$/, '')}/new-quiz/` : '',
          php_enabled: true,
          php_socket: 'unix:/var/run/php/php8.4-fpm.sock',
          proxy_pass: isStatic ? '' : 'http://127.0.0.1:4000',
          websocket: false,
          custom_config: ''
        }
      ]
    }));
  };

  const removeLocation = (idx) => {
    setFormData(prev => ({
      ...prev,
      custom_locations: prev.custom_locations.filter((_, i) => i !== idx)
    }));
  };

  const updateLocation = (idx, field, value) => {
    setFormData(prev => {
      const updated = [...prev.custom_locations];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, custom_locations: updated };
    });
  };

  // Generate live preview string
  const selectedCert = certificates.find(c => c.id === parseInt(formData.ssl_certificate_id, 10));
  let previewConfig = '';
  try {
    const domainsArray = formData.domain_names.split(',').map(d => d.trim()).filter(Boolean);
    previewConfig = generateNginxConfig({
      ...formData,
      id: host?.id || 'new',
      domain_names: domainsArray
    }, selectedCert);
  } catch (e) {
    previewConfig = '# Incomplete configuration for preview';
  }

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onClose={onClose} className="max-w-3xl w-full p-0 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-3 border-b border-border bg-card/50">
          <div className="flex items-center justify-between pr-8">
            <div className="flex items-center space-x-2.5">
              <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                {formData.type === 'static' ? <FolderOpen className="h-5 w-5" /> : formData.type === 'redirect' ? <ArrowRightLeft className="h-5 w-5" /> : <Globe className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-base font-bold">
                  {host ? `Edit Proxy Host: ${host.name}` : prefillData ? `Deploy App: ${prefillData.name}` : 'Create New Proxy Host'}
                </DialogTitle>
                <DialogDescription>
                  Configure domain routing, reverse proxy targets, SSL encryption, and security policies
                </DialogDescription>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPasteModal(true)}
              className="text-xs hidden sm:flex items-center gap-1.5"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Paste Nginx Conf</span>
            </Button>
          </div>

          {/* Touch-Friendly Tabs Navigation */}
          <div className="pt-3">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid grid-cols-4 w-full h-9">
                <TabsTrigger value="routing" className="text-xs">
                  <Server className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
                  <span>Routing</span>
                </TabsTrigger>
                <TabsTrigger value="ssl" className="text-xs">
                  <ShieldCheck className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
                  <span>SSL Security</span>
                </TabsTrigger>
                <TabsTrigger value="advanced" className="text-xs">
                  <Settings2 className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
                  <span>Rules</span>
                </TabsTrigger>
                <TabsTrigger value="preview" className="text-xs">
                  <FileCode className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
                  <span>Conf Preview</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </DialogHeader>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3.5 rounded-xl bg-destructive/15 border border-destructive/30 text-destructive text-xs flex items-center space-x-2 animate-in fade-in"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: Routing */}
          {activeTab === 'routing' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="host-name">Host Name / Identifier</Label>
                  <Input
                    id="host-name"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Master Quiz App"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="host-type">Host Type</Label>
                  <Select
                    id="host-type"
                    value={formData.type}
                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="proxy">Reverse Proxy (Node, Python, Go, Docker)</option>
                    <option value="static">Static SPA Website (HTML, React, Vite build)</option>
                    <option value="redirect">Domain 301/302 Redirect</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="host-domains">Domain Names (Comma separated)</Label>
                  <span className="text-[11px] text-muted-foreground">Wildcards & multi-domains supported</span>
                </div>
                <Input
                  id="host-domains"
                  required
                  value={formData.domain_names}
                  onChange={e => setFormData({ ...formData, domain_names: e.target.value })}
                  placeholder="quiz.masteracademy.lk, www.quiz.masteracademy.lk"
                />
              </div>

              {/* Type specific fields */}
              {formData.type === 'proxy' && (
                <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-4">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Server className="h-4 w-4 text-primary" />
                    Upstream Forward Destination
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="fwd-scheme" className="text-[11px] text-muted-foreground">Scheme</Label>
                      <Select
                        id="fwd-scheme"
                        value={formData.forward_scheme}
                        onChange={e => setFormData({ ...formData, forward_scheme: e.target.value })}
                      >
                        <option value="http">http://</option>
                        <option value="https">https://</option>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="fwd-host" className="text-[11px] text-muted-foreground">Forward Host IP</Label>
                      <Input
                        id="fwd-host"
                        required
                        value={formData.forward_host}
                        onChange={e => setFormData({ ...formData, forward_host: e.target.value })}
                        placeholder="127.0.0.1"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="fwd-port" className="text-[11px] text-muted-foreground">Forward Port</Label>
                      <Input
                        id="fwd-port"
                        type="number"
                        required
                        value={formData.forward_port}
                        onChange={e => setFormData({ ...formData, forward_port: e.target.value })}
                        placeholder="3000"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border/60">
                    <div>
                      <Label className="text-xs font-semibold cursor-pointer">WebSocket Support</Label>
                      <p className="text-[11px] text-muted-foreground">Sets Upgrade & Connection headers for Socket.io / realtime apps</p>
                    </div>
                    <Switch
                      checked={formData.websocket_support}
                      onCheckedChange={checked => setFormData({ ...formData, websocket_support: checked })}
                    />
                  </div>
                </div>
              )}

              {formData.type === 'static' && (
                <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="static-path">Root Directory Path on VPS</Label>
                    <Input
                      id="static-path"
                      required
                      value={formData.static_path}
                      onChange={e => setFormData({ ...formData, static_path: e.target.value })}
                      placeholder="/var/www/my-frontend/dist"
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div>
                      <Label className="text-xs font-semibold cursor-pointer">SPA Mode (try_files $uri /index.html)</Label>
                      <p className="text-[11px] text-muted-foreground">Routes subpaths to index.html for React Router & client-side routes</p>
                    </div>
                    <Switch
                      checked={formData.spa_mode}
                      onCheckedChange={checked => setFormData({ ...formData, spa_mode: checked })}
                    />
                  </div>
                </div>
              )}

              {formData.type === 'redirect' && (
                <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label htmlFor="redir-url">Redirect Target URL</Label>
                      <Input
                        id="redir-url"
                        required
                        value={formData.redirect_url}
                        onChange={e => setFormData({ ...formData, redirect_url: e.target.value })}
                        placeholder="https://newdomain.com"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="redir-code">HTTP Status Code</Label>
                      <Select
                        id="redir-code"
                        value={formData.redirect_code}
                        onChange={e => setFormData({ ...formData, redirect_code: parseInt(e.target.value, 10) })}
                      >
                        <option value="301">301 (Permanent)</option>
                        <option value="302">302 (Temporary)</option>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Status toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-muted/20 border border-border">
                <div>
                  <Label className="text-xs font-semibold cursor-pointer">Host Status Enabled</Label>
                  <p className="text-[11px] text-muted-foreground">If disabled, the site will be symlink-detached from sites-enabled</p>
                </div>
                <Switch
                  checked={formData.enabled}
                  onCheckedChange={checked => setFormData({ ...formData, enabled: checked })}
                />
              </div>
            </div>
          )}

          {/* TAB 2: SSL Security */}
          {activeTab === 'ssl' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-muted/30 border border-border">
                <div>
                  <Label className="text-xs font-bold text-foreground cursor-pointer flex items-center gap-1.5">
                    <Lock className="h-4 w-4 text-emerald-400" />
                    Enable SSL / TLS Encryption
                  </Label>
                  <p className="text-[11px] text-muted-foreground">Listens on port 443 with HTTPS certificates</p>
                </div>
                <Switch
                  checked={formData.ssl_enabled}
                  onCheckedChange={checked => setFormData({ ...formData, ssl_enabled: checked })}
                />
              </div>

              {formData.ssl_enabled && (
                <div className="space-y-4 p-4 rounded-xl bg-muted/20 border border-border animate-in fade-in">
                  <div className="space-y-1.5">
                    <Label htmlFor="ssl-cert">Select Installed Certificate</Label>
                    <Select
                      id="ssl-cert"
                      value={formData.ssl_certificate_id}
                      onChange={e => setFormData({ ...formData, ssl_certificate_id: e.target.value })}
                    >
                      <option value="">-- Choose Let's Encrypt or Custom Certificate --</option>
                      {certificates.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.domain} ({c.provider}) {c.expires_at ? `— Expires: ${new Date(c.expires_at).toLocaleDateString()}` : ''}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="p-3 rounded-xl bg-card border border-border flex items-center justify-between">
                      <div>
                        <Label className="text-xs font-semibold">Force HTTPS</Label>
                        <p className="text-[10px] text-muted-foreground">Redirect port 80 to 443</p>
                      </div>
                      <Switch
                        checked={formData.ssl_forced}
                        onCheckedChange={checked => setFormData({ ...formData, ssl_forced: checked })}
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-card border border-border flex items-center justify-between">
                      <div>
                        <Label className="text-xs font-semibold">HTTP/2 Support</Label>
                        <p className="text-[10px] text-muted-foreground">High-speed multiplexing</p>
                      </div>
                      <Switch
                        checked={formData.http2_enabled}
                        onCheckedChange={checked => setFormData({ ...formData, http2_enabled: checked })}
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-card border border-border flex items-center justify-between">
                      <div>
                        <Label className="text-xs font-semibold">HSTS Policy</Label>
                        <p className="text-[10px] text-muted-foreground">Strict transport security</p>
                      </div>
                      <Switch
                        checked={formData.hsts_enabled}
                        onCheckedChange={checked => setFormData({ ...formData, hsts_enabled: checked })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Advanced Rules */}
          {activeTab === 'advanced' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="max-body-size">Client Max Body Size (Upload Limit)</Label>
                  <Input
                    id="max-body-size"
                    value={formData.client_max_body_size}
                    onChange={e => setFormData({ ...formData, client_max_body_size: e.target.value })}
                    placeholder="50M, 100M, 1G"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ip-whitelist">IP Whitelist (Comma separated)</Label>
                  <Input
                    id="ip-whitelist"
                    value={formData.ip_whitelist}
                    onChange={e => setFormData({ ...formData, ip_whitelist: e.target.value })}
                    placeholder="192.168.1.1, 10.0.0.0/24 (leave blank for public)"
                  />
                </div>
              </div>

              {/* Rate Limiting */}
              <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold">Rate Limiting (Anti-DDoS)</Label>
                    <p className="text-[11px] text-muted-foreground">Throttles requests to prevent API abuse</p>
                  </div>
                  <Switch
                    checked={formData.rate_limit_enabled}
                    onCheckedChange={checked => setFormData({ ...formData, rate_limit_enabled: checked })}
                  />
                </div>

                {formData.rate_limit_enabled && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] text-muted-foreground">Rate</Label>
                      <Input
                        value={formData.rate_limit_rate}
                        onChange={e => setFormData({ ...formData, rate_limit_rate: e.target.value })}
                        placeholder="10r/s"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] text-muted-foreground">Burst</Label>
                      <Input
                        type="number"
                        value={formData.rate_limit_burst}
                        onChange={e => setFormData({ ...formData, rate_limit_burst: parseInt(e.target.value, 10) })}
                        placeholder="20"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Basic Auth */}
              <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold">HTTP Basic Authentication</Label>
                    <p className="text-[11px] text-muted-foreground">Password-protect entire host with htpasswd</p>
                  </div>
                  <Switch
                    checked={formData.basic_auth_enabled}
                    onCheckedChange={checked => setFormData({ ...formData, basic_auth_enabled: checked })}
                  />
                </div>

                {formData.basic_auth_enabled && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] text-muted-foreground">Username</Label>
                      <Input
                        value={formData.basic_auth_user}
                        onChange={e => setFormData({ ...formData, basic_auth_user: e.target.value })}
                        placeholder="admin"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] text-muted-foreground">Password</Label>
                      <Input
                        type="password"
                        value={formData.basic_auth_pass}
                        onChange={e => setFormData({ ...formData, basic_auth_pass: e.target.value })}
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Custom Locations */}
              <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold">Custom Location Blocks</Label>
                    <p className="text-[11px] text-muted-foreground">Route subpaths to separate ports (Proxy) or VPS folders (Alias)</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addLocation}>
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    <span>Add Location</span>
                  </Button>
                </div>

                {formData.custom_locations.map((loc, idx) => {
                  const locType = loc.type || (loc.alias_path ? 'alias' : 'proxy');
                  return (
                    <div key={idx} className="p-3.5 rounded-lg bg-card border border-border space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="text-[11px] font-bold text-foreground">Location #{idx + 1}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                            {loc.path || '/'}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive hover:bg-destructive/10"
                          onClick={() => removeLocation(idx)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] text-muted-foreground">Subpath URL</Label>
                          <Input
                            placeholder="/topic-6-quiz/"
                            value={loc.path}
                            onChange={e => updateLocation(idx, 'path', e.target.value)}
                            className="text-xs font-mono"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] text-muted-foreground">Location Type</Label>
                          <Select
                            value={locType}
                            onChange={e => updateLocation(idx, 'type', e.target.value)}
                            className="text-xs"
                          >
                            <option value="alias">Static Folder Alias (alias ...)</option>
                            <option value="proxy">Reverse Proxy (proxy_pass)</option>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] text-muted-foreground">
                            {locType === 'alias' ? 'VPS Directory Path' : 'Upstream Target (proxy_pass)'}
                          </Label>
                          {locType === 'alias' ? (
                            <Input
                              placeholder="/home/kosuke/al-ict-quiz/topic-6-quiz/"
                              value={loc.alias_path || ''}
                              onChange={e => updateLocation(idx, 'alias_path', e.target.value)}
                              className="text-xs font-mono"
                            />
                          ) : (
                            <Input
                              placeholder="http://127.0.0.1:4000"
                              value={loc.proxy_pass || ''}
                              onChange={e => updateLocation(idx, 'proxy_pass', e.target.value)}
                              className="text-xs font-mono"
                            />
                          )}
                        </div>
                      </div>

                      {locType === 'alias' && (
                        <div className="pt-2 flex items-center justify-between border-t border-border/50 text-xs">
                          <span className="text-[11px] text-muted-foreground">PHP FastCGI Execution</span>
                          <div className="flex items-center space-x-2">
                            <span className="text-[10px] font-mono text-muted-foreground">{loc.php_socket || 'php-fpm'}</span>
                            <Switch
                              checked={loc.php_enabled !== false}
                              onCheckedChange={checked => updateLocation(idx, 'php_enabled', checked)}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Advanced Custom Directives */}
              <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold">Advanced Custom Directives</Label>
                    <p className="text-[11px] text-muted-foreground">Raw Nginx directives injected directly into the server block</p>
                  </div>
                </div>
                <textarea
                  rows={4}
                  placeholder="# e.g. location ~ \.php$ { include snippets/fastcgi-php.conf; fastcgi_pass ...; }"
                  value={formData.custom_nginx_config || ''}
                  onChange={e => setFormData({ ...formData, custom_nginx_config: e.target.value })}
                  className="w-full bg-background border border-border rounded-lg p-3 text-xs text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>
          )}

          {/* TAB 4: Conf Preview */}
          {activeTab === 'preview' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Nginx Syntax Preview</span>
                <Badge variant="outline" className="text-[10px] text-primary border-primary/30">
                  Auto-Generated
                </Badge>
              </div>

              <pre className="p-4 rounded-xl bg-background border border-border font-mono text-[11px] text-foreground/90 whitespace-pre overflow-x-auto max-h-[350px]">
                {previewConfig}
              </pre>
            </div>
          )}

          {/* Fixed Action Footer */}
          <div className="pt-4 border-t border-border flex items-center justify-between">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="gradient" size="sm" loading={loading}>
              <Check className="h-4 w-4 mr-1.5" />
              <span>{loading ? 'Saving...' : host ? 'Update Host' : 'Create & Apply Host'}</span>
            </Button>
          </div>
        </form>
      </DialogContent>

      {/* Submodal for Pasting Nginx Config */}
      <Dialog open={showPasteModal} onOpenChange={setShowPasteModal}>
        <DialogContent onClose={() => setShowPasteModal(false)}>
          <DialogHeader>
            <DialogTitle>Paste Existing Nginx Config</DialogTitle>
            <DialogDescription>
              Paste any raw server block to auto-populate the routing and upstream parameters.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <textarea
              rows={8}
              value={pasteConfigText}
              onChange={e => setPasteConfigText(e.target.value)}
              placeholder="server {&#10;    listen 80;&#10;    server_name myapp.com;&#10;    location / {&#10;        proxy_pass http://127.0.0.1:3000;&#10;    }&#10;}"
              className="w-full bg-background border border-border rounded-xl p-3 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowPasteModal(false)}>
              Cancel
            </Button>
            <Button variant="default" size="sm" onClick={handleParseAndApply}>
              Extract & Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
