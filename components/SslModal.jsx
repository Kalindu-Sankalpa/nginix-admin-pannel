'use client';

import React, { useState } from 'react';
import { ShieldCheck, Lock, Upload, Check, AlertCircle, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SslModal({ isOpen, onClose, onCertIssued }) {
  const [activeTab, setActiveTab] = useState('letsencrypt');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Let's Encrypt form
  const [leDomain, setLeDomain] = useState('');
  const [leEmail, setLeEmail] = useState('');

  // Custom cert form
  const [customDomain, setCustomDomain] = useState('');
  const [customCert, setCustomCert] = useState('');
  const [customKey, setCustomKey] = useState('');

  if (!isOpen) return null;

  const handleIssueLetsEncrypt = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ssl/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: leDomain.trim(), email: leEmail.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to issue Let\'s Encrypt certificate');

      onCertIssued(data.certificate);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadCustom = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ssl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: customDomain.trim(),
          cert: customCert.trim(),
          key: customKey.trim(),
          certContent: customCert.trim(),
          keyContent: customKey.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to install custom certificate');

      onCertIssued(data.certificate);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onClose={onClose} className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center space-x-2">
            <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Install SSL / TLS Certificate</DialogTitle>
              <DialogDescription>
                Provision automatic free Let's Encrypt certificates or upload existing SSL keys
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="py-2 space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="letsencrypt" className="text-xs">
                <Sparkles className="h-3.5 w-3.5 mr-1.5 text-primary" />
                <span>Let's Encrypt (Automated)</span>
              </TabsTrigger>
              <TabsTrigger value="custom" className="text-xs">
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                <span>Custom SSL Key</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {error && (
            <div className="p-3 rounded-xl bg-destructive/15 border border-destructive/30 text-destructive text-xs flex items-center space-x-2 animate-in fade-in">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === 'letsencrypt' ? (
            <form onSubmit={handleIssueLetsEncrypt} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-emerald-400" />
                  Prerequisites for Let's Encrypt
                </p>
                <p>
                  Ensure your domain DNS A-Record points to this VPS server IP before issuing, as Let's Encrypt validates via HTTP-01 challenge.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="le-domain">Primary Domain Name</Label>
                <Input
                  id="le-domain"
                  required
                  placeholder="e.g. app.masteracademy.lk"
                  value={leDomain}
                  onChange={e => setLeDomain(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="le-email">Contact Email (for renewal notices)</Label>
                <Input
                  id="le-email"
                  type="email"
                  required
                  placeholder="admin@masteracademy.lk"
                  value={leEmail}
                  onChange={e => setLeEmail(e.target.value)}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" variant="gradient" size="sm" loading={loading}>
                  <ShieldCheck className="h-4 w-4 mr-1.5" />
                  <span>{loading ? 'Requesting Certificate...' : 'Request Let\'s Encrypt SSL'}</span>
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <form onSubmit={handleUploadCustom} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cust-domain">Domain Name</Label>
                <Input
                  id="cust-domain"
                  required
                  placeholder="e.g. secure.domain.com"
                  value={customDomain}
                  onChange={e => setCustomDomain(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cust-cert">Certificate (.crt / .pem / fullchain)</Label>
                <textarea
                  id="cust-cert"
                  required
                  rows={4}
                  placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                  value={customCert}
                  onChange={e => setCustomCert(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl p-3 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cust-key">Private Key (.key)</Label>
                <textarea
                  id="cust-key"
                  required
                  rows={4}
                  placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                  value={customKey}
                  onChange={e => setCustomKey(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl p-3 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" variant="default" size="sm" loading={loading}>
                  <Check className="h-4 w-4 mr-1.5" />
                  <span>{loading ? 'Installing...' : 'Install Custom SSL'}</span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
