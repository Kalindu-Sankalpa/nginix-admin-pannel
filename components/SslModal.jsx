'use client';

import React, { useState } from 'react';
import { ShieldCheck, Lock, Upload, Check, AlertCircle, Key } from 'lucide-react';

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

  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
          key: customKey.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save custom certificate');

      onCertIssued(data.certificate);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
    >
      <div className="w-full max-w-xl bg-[#0f172a] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-[#0c1220] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Add SSL Certificate</h2>
              <p className="text-xs text-slate-400">Issue free Let's Encrypt cert or upload your custom SSL</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white font-bold px-2 py-1">
            ✕
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex border-b border-slate-800 bg-slate-900/40 px-6 pt-2 space-x-2">
          <button
            onClick={() => setActiveTab('letsencrypt')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition border-b-2 ${
              activeTab === 'letsencrypt'
                ? 'border-cyan-400 text-cyan-300 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            🔒 Free Let's Encrypt (Certbot)
          </button>
          <button
            onClick={() => setActiveTab('custom')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition border-b-2 ${
              activeTab === 'custom'
                ? 'border-cyan-400 text-cyan-300 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            📁 Custom Certificate (.crt / .key)
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="font-mono">{error}</div>
            </div>
          )}

          {activeTab === 'letsencrypt' ? (
            <form onSubmit={handleIssueLetsEncrypt} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-xs leading-relaxed">
                ℹ️ Make sure the domain name is pointing to this VPS public IP address before issuing, so the ACME challenge can complete.
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Primary Domain Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="quiz.masteracademy.lk"
                  value={leDomain}
                  onChange={e => setLeDomain(e.target.value)}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Notification Email (for expiry reminders)
                </label>
                <input
                  type="email"
                  placeholder="admin@masteracademy.lk"
                  value={leEmail}
                  onChange={e => setLeEmail(e.target.value)}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-medium rounded-xl hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center space-x-2 px-5 py-2 bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 text-xs font-bold rounded-xl hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  <span>{loading ? 'Requesting from Let\'s Encrypt...' : 'Issue Certificate'}</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleUploadCustom} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Domain Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. masteracademy.lk"
                  value={customDomain}
                  onChange={e => setCustomDomain(e.target.value)}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  SSL Certificate (.crt / .pem / fullchain) *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                  value={customCert}
                  onChange={e => setCustomCert(e.target.value)}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-xl p-3 text-xs text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Private Key (.key) *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                  value={customKey}
                  onChange={e => setCustomKey(e.target.value)}
                  className="w-full bg-[#090d16] border border-slate-700 rounded-xl p-3 text-xs text-slate-100 font-mono"
                />
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-medium rounded-xl hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center space-x-2 px-5 py-2 bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 text-xs font-bold rounded-xl hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  <span>{loading ? 'Saving...' : 'Save Certificate'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
