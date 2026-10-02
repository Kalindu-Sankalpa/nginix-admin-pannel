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
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: selectedFile, content })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save configuration');
      }

      setStatusMessage({ text: data.message || 'Configuration saved and Nginx reloaded!', isError: false });
      fetchBackups();
    } catch (err) {
      setStatusMessage({ text: err.message, isError: true });
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (backupId) => {
    if (!confirm('Are you sure you want to rollback to this configuration snapshot?')) return;

    setSaving(true);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/configs/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backupId })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to restore backup');

      setStatusMessage({ text: data.message, isError: false });
      fetchFileContent(selectedFile);
      fetchBackups();
    } catch (err) {
      setStatusMessage({ text: err.message, isError: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* File List & Backups Column */}
      <div className="space-y-6 lg:col-span-1">
        {/* Available Config Files */}
        <div className="p-4 rounded-2xl bg-[#0f172a] border border-slate-800 space-y-3">
          <div className="flex items-center space-x-2 text-cyan-400">
            <FolderOpen className="h-4 w-4" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Nginx Config Files</h3>
          </div>

          <div className="space-y-1">
            {files.map(f => (
              <button
                key={f.name}
                onClick={() => setSelectedFile(f.name)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-mono transition text-left ${
                  selectedFile === f.name
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center space-x-2 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </div>
                {f.isEnabled && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" title="Active in sites-enabled"></span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Snapshot History & Rollbacks */}
        <div className="p-4 rounded-2xl bg-[#0f172a] border border-slate-800 space-y-3">
          <div className="flex items-center space-x-2 text-amber-400">
            <History className="h-4 w-4" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Version Snapshots</h3>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {backups.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No snapshots yet.</p>
            ) : (
              backups.map(b => (
                <div key={b.id} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-cyan-400 text-[11px] truncate max-w-[120px]">{b.filename}</span>
                    <button
                      onClick={() => handleRollback(b.id)}
                      title="Rollback to this snapshot"
                      className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 font-semibold"
                    >
                      Rollback
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-500 block">
                    {new Date(b.created_at).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Editor Main Window */}
      <div className="lg:col-span-3 space-y-4">
        {statusMessage && (
          <div className={`p-4 rounded-2xl border text-xs flex items-start space-x-3 ${
            statusMessage.isError 
              ? 'bg-rose-950/80 border-rose-800 text-rose-200' 
              : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
          }`}>
            {statusMessage.isError ? (
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="font-mono whitespace-pre-wrap">{statusMessage.text}</div>
          </div>
        )}

        <div className="rounded-2xl bg-[#090d16] border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
          {/* Editor Header Bar */}
          <div className="px-5 py-3 border-b border-slate-800 bg-[#0c1220] flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FileCode2 className="h-4 w-4 text-cyan-400" />
              <span className="font-mono text-xs font-semibold text-slate-200">{selectedFile}</span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => fetchFileContent(selectedFile)}
                disabled={loading || saving}
                title="Discard unsaved changes and reload file from disk"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center space-x-1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>

              <button
                onClick={handleSave}
                disabled={saving || loading}
                className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 text-xs font-bold transition shadow-md active:scale-95 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Testing & Saving...' : 'Save & Validate (nginx -t)'}</span>
              </button>
            </div>
          </div>

          {/* Text Editor */}
          <div className="p-4 bg-[#060911]">
            <textarea
              rows={22}
              value={content}
              onChange={e => setContent(e.target.value)}
              disabled={loading}
              spellCheck={false}
              className="w-full bg-transparent font-mono text-xs text-slate-200 leading-relaxed focus:outline-none resize-y selection:bg-cyan-500 selection:text-black"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
