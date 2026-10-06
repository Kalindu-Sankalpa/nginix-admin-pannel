'use client';

import React, { useState, useEffect } from 'react';
import { 
  FileCode2, 
  Save, 
  RotateCcw, 
  AlertCircle, 
  CheckCircle2, 
  History, 
  FolderOpen,
  FileText
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Toast } from '@/components/ui/toast';

export default function NginxEditor() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState('nginx.conf');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [backups, setBackups] = useState([]);
  const [statusMessage, setStatusMessage] = useState(null);

  const fetchFiles = async () => {
    try {
      const res = await fetch('/api/configs');
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files || []);
        if (data.files && data.files.length > 0 && !selectedFile) {
          setSelectedFile(data.files[0].name);
        }
      }
    } catch (e) {}
  };

  const fetchFileContent = async (fileName) => {
    if (!fileName) return;
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/configs?file=${encodeURIComponent(fileName)}`);
      if (res.ok) {
        const data = await res.json();
        setContent(data.content || '');
      }
    } catch (e) {
      setStatusMessage({ text: 'Failed to load file: ' + e.message, isError: true });
    } finally {
      setLoading(false);
    }
  };

  const fetchBackups = async () => {
    try {
      const res = await fetch('/api/configs/backups');
      if (res.ok) {
        const data = await res.json();
        setBackups(data.backups || []);
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchFiles();
    fetchBackups();
  }, []);

  useEffect(() => {
    if (selectedFile) {
      fetchFileContent(selectedFile);
    }
  }, [selectedFile]);

  const handleSave = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/configs', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: selectedFile, filename: selectedFile, content })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Syntax validation failed');
      }

      setStatusMessage({
        text: 'File saved and Nginx syntax verified successfully! Backup created.',
        isError: false
      });
      fetchBackups();
    } catch (err) {
      setStatusMessage({ text: err.message, isError: true });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreBackup = (backupContent) => {
    if (confirm('Replace current editor text with this backup version?')) {
      setContent(backupContent);
    }
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <Toast
          message={statusMessage.text}
          isError={statusMessage.isError}
          onClose={() => setStatusMessage(null)}
        />
      )}

      {/* Editor Canvas */}
      <Card className="border-border bg-card/90 shadow-xl overflow-hidden">
        {/* Editor Toolbar */}
        <div className="p-4 border-b border-border bg-card/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <FileCode2 className="h-5 w-5" />
            </div>

            <div className="w-56 sm:w-72">
              <Select
                value={selectedFile}
                onChange={e => setSelectedFile(e.target.value)}
              >
                {files.map(f => (
                  <option key={f.name} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchFileContent(selectedFile)}
              disabled={loading}
              className="text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              <span>Reset</span>
            </Button>

            <Button
              variant="gradient"
              size="sm"
              onClick={handleSave}
              loading={saving}
              className="text-xs"
            >
              <Save className="h-3.5 w-3.5 mr-1" />
              <span>Save & Test Syntax</span>
            </Button>
          </div>
        </div>

        {/* Textarea Area */}
        <div className="relative">
          {loading && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-xs flex items-center justify-center z-10 text-xs text-muted-foreground animate-pulse">
              Reading configuration file from disk...
            </div>
          )}

          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            rows={22}
            spellCheck={false}
            className="w-full p-4 bg-background font-mono text-xs text-foreground/90 leading-relaxed focus:outline-none resize-y"
            placeholder="# Nginx configuration code..."
          />
        </div>

        <div className="p-3 border-t border-border bg-card/30 flex items-center justify-between text-[11px] text-muted-foreground">
          <div className="flex items-center space-x-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
            <span>Zero-Downtime Safe Validation Active</span>
          </div>
          <span className="font-mono">{content.split('\n').length} lines</span>
        </div>
      </Card>

      {/* Configuration Backups Timeline */}
      <Card className="border-border bg-card/90 shadow-xl">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex items-center space-x-2 text-primary">
            <History className="h-4 w-4" />
            <CardTitle className="text-sm">Automated Configuration Snapshots</CardTitle>
          </div>
          <CardDescription>
            Snapshots automatically generated before any file write or host mutation. Click rollback to restore instantly.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4">
          {backups.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">No backups created yet.</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {backups.map(b => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-muted/20 border border-border flex items-center justify-between hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-foreground font-mono">{b.filename}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(b.created_at).toLocaleString()} • Action: {b.action}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => handleRestoreBackup(b.content)}
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    <span>Rollback</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
