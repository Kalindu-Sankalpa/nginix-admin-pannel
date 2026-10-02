'use client';

import React, { useState, useEffect } from 'react';
import { 
  Download, 
  FolderSearch, 
  FileCode2, 
  Check, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight,
  Globe,
  Sparkles
} from 'lucide-react';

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
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

      onImportSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleImportRaw = async (e) => {
    e.preventDefault();
    if (!rawConfig.trim()) {
      setError('Please paste your Nginx server block configuration');
      return;
    }

    setImporting(true);
    setError(null);
    try {
      const res = await fetch('/api/hosts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawConfig })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to import configuration');

      onImportSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
    >
      <div className="w-full max-w-2xl bg-[#0f172a] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#0c1220] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Import Existing Nginx Configs</h2>
              <p className="text-xs text-slate-400">Reverse-engineer manual server blocks directly into the GUI dashboard</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white font-bold px-2 py-1">
            ✕
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-800 bg-slate-900/40 px-6 pt-2 space-x-2">
          <button
            onClick={() => setActiveTab('scan')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition border-b-2 ${
              activeTab === 'scan'
                ? 'border-cyan-400 text-cyan-300 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            🔍 Scan VPS Files (/etc/nginx)
          </button>
          <button
            onClick={() => setActiveTab('paste')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition border-b-2 ${
              activeTab === 'paste'
                ? 'border-cyan-400 text-cyan-300 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            📋 Paste Raw .conf Text
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="font-mono">{error}</div>
            </div>
          )}

          {activeTab === 'scan' ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                Found the following configuration files in your VPS <code className="text-cyan-400 font-mono">/etc/nginx/sites-available/</code>:
              </p>

              {loading ? (
                <div className="p-8 text-center text-slate-500 text-xs">Scanning /etc/nginx/sites-available...</div>
              ) : availableFiles.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-900/40 border border-slate-800 text-slate-500 text-xs">
                  No unmanaged configuration files found in /etc/nginx/sites-available/.
                </div>
              ) : (
                <div className="space-y-2">
                  {availableFiles.map((file, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs text-slate-100 font-mono">{file.filename}</span>
                          {file.isAlreadyImported && (
                            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                              Already in GUI
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-3 text-[11px] text-slate-400 font-mono">
                          <span>Domains: {file.parsed.domain_names.join(', ')}</span>
                          <span className="capitalize">Type: {file.parsed.type}</span>
                        </div>
                      </div>

                      {!file.isAlreadyImported ? (
                        <button
                          onClick={() => handleImportFile(file.filename)}
                          disabled={importing}
                          className="flex items-center space-x-1 px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition active:scale-95 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Import to GUI</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 font-medium">Synced</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleImportRaw} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Paste Raw Nginx Server Block (.conf)
                </label>
                <textarea
                  rows={12}
                  required
                  placeholder="server {&#10;    listen 80;&#10;    server_name alict.kosuke-sahashi.space;&#10;    root /home/kosuke/al-ict-quiz;&#10;    ...&#10;}"
                  value={rawConfig}
                  onChange={e => setRawConfig(e.target.value)}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-xl p-3 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500 leading-relaxed"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Our parser will automatically extract your domains, root paths, PHP FastCGI handlers, and subpaths into visual GUI records.
                </p>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-medium rounded-xl hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="flex items-center space-x-2 px-5 py-2 bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 text-xs font-bold rounded-xl hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{importing ? 'Reverse-Engineering...' : 'Parse & Import to GUI'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
