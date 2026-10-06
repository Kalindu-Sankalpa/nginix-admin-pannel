'use client';

import React, { useState, useEffect } from 'react';
import { 
  Download, 
  FolderSearch, 
  FileCode2, 
  Check, 
  AlertCircle, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function ImportHostModal({ isOpen, onClose, onImportSuccess }) {
  const [activeTab, setActiveTab] = useState('scan');
  const [availableFiles, setAvailableFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [rawConfig, setRawConfig] = useState('');
  const [error, setError] = useState(null);

  const fetchAvailable = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/hosts/import');
      if (res.ok) {
        const data = await res.json();
        setAvailableFiles(data.availableFiles || []);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAvailable();
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleImportFile = async (filename) => {
    setImporting(true);
    setError(null);
    try {
      const res = await fetch('/api/hosts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to import configuration');

      onImportSuccess(data.host);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleImportRaw = async (e) => {
    e.preventDefault();
    if (!rawConfig.trim()) return;

    setImporting(true);
    setError(null);
    try {
      const res = await fetch('/api/hosts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawConfig: rawConfig.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to import raw configuration');

      onImportSuccess(data.host);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onClose={onClose} className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center space-x-2">
            <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Import Existing Nginx Configuration</DialogTitle>
              <DialogDescription>
                Convert existing standalone VPS virtual hosts into NginxPulse managed database records
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="py-2 space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="scan" className="text-xs">
                <FolderSearch className="h-3.5 w-3.5 mr-1.5" />
                <span>Scan /etc/nginx Directory</span>
              </TabsTrigger>
              <TabsTrigger value="paste" className="text-xs">
                <FileCode2 className="h-3.5 w-3.5 mr-1.5" />
                <span>Paste Raw Server Block</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {error && (
            <div className="p-3 rounded-xl bg-destructive/15 border border-destructive/30 text-destructive text-xs flex items-center space-x-2 animate-in fade-in">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === 'scan' ? (
            <div className="space-y-3">
              {loading ? (
                <div className="py-8 text-center text-xs text-muted-foreground animate-pulse">
                  Scanning Nginx sites-available directory...
                </div>
              ) : availableFiles.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-border rounded-xl p-4 space-y-2">
                  <p className="text-xs text-muted-foreground">No unmanaged .conf files found in your Nginx sites directory.</p>
                  <Button variant="outline" size="sm" onClick={() => setActiveTab('paste')}>
                    Paste Config Instead
                  </Button>
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {availableFiles.map((f, idx) => {
                    const fileName = f.filename || f.name;
                    const displayName = f.parsed?.name || fileName;
                    const domainList = f.parsed?.domain_names || f.domains || [];
                    const isImported = Boolean(f.isAlreadyImported);

                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-muted/30 border border-border flex items-center justify-between hover:border-primary/40 transition-colors gap-3"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <FileCode2 className="h-4 w-4 text-primary shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center space-x-2">
                              <p className="text-xs font-semibold text-foreground truncate">{displayName}</p>
                              {isImported && (
                                <Badge variant="secondary" className="text-[9px] py-0 px-1 shrink-0">
                                  In GUI
                                </Badge>
                              )}
                              {f.isEnabled && (
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" title="Enabled on Nginx" />
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {domainList.length > 0 ? domainList.join(', ') : fileName}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant={isImported ? "outline" : "default"}
                          size="sm"
                          disabled={importing}
                          onClick={() => handleImportFile(fileName)}
                          className="text-xs h-8 shrink-0"
                        >
                          <span>{isImported ? 'Re-sync' : 'Import'}</span>
                          <ArrowRight className="h-3 w-3 ml-1" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleImportRaw} className="space-y-3">
              <textarea
                rows={8}
                required
                value={rawConfig}
                onChange={e => setRawConfig(e.target.value)}
                placeholder="server {&#10;    listen 80;&#10;    server_name portal.example.com;&#10;    location / {&#10;        proxy_pass http://127.0.0.1:8080;&#10;    }&#10;}"
                className="w-full bg-background border border-border rounded-xl p-3 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />

              <DialogFooter>
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" variant="gradient" size="sm" loading={importing}>
                  <Check className="h-4 w-4 mr-1.5" />
                  <span>Parse & Import</span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
