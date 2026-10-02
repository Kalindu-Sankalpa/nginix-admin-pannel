'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { 
  Settings, 
  User, 
  Lock, 
  Server, 
  Save, 
  Check, 
  AlertCircle, 
  CheckCircle2,
  FolderOpen,
  ShieldCheck,
  History
} from 'lucide-react';

export default function SettingsPage() {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Password change state
  const [adminName, setAdminName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const loadData = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setSettings(data.settings || {});
        setAuditLogs(data.auditLogs || []);
        if (data.user) {
          setAdminName(data.user.name);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      setToast({ text: 'Passwords do not match!', isError: true });
      return;
    }

    setSaving(true);
    setToast(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: adminName,
          newPassword: newPassword || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile');

      setToast({ text: 'Profile updated successfully!', isError: false });
      setNewPassword('');
      setConfirmPassword('');
      loadData();
    } catch (err) {
      setToast({ text: err.message, isError: true });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNginxPaths = async (e) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update paths');

      setToast({ text: 'Nginx system paths updated successfully!', isError: false });
      loadData();
    } catch (err) {
      setToast({ text: err.message, isError: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-6 md:p-8 space-y-8 max-w-7xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-2">
                <Settings className="h-6 w-6 text-cyan-400" />
                <span>System & Server Settings</span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Configure administrator access, Nginx directories, and system preferences
              </p>
            </div>
          </div>

          {toast && (
            <div className={`p-4 rounded-2xl border text-xs flex items-center space-x-3 ${
              toast.isError ? 'bg-rose-950/80 border-rose-800 text-rose-200' : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
            }`}>
              {toast.isError ? <AlertCircle className="h-4 w-4 text-rose-400" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              <span>{toast.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Admin Profile & Password */}
            <div className="p-6 rounded-2xl bg-[#0f172a] border border-slate-800 space-y-5 shadow-xl">
              <div className="flex items-center space-x-2 text-cyan-400">
                <User className="h-5 w-5" />
                <h3 className="text-sm font-bold text-slate-100">Administrator Profile & Security</h3>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || 'admin@masteracademy.lk'}
                    className="w-full bg-[#090d16]/60 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-400 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={e => setAdminName(e.target.value)}
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-3">
                  <span className="text-xs font-semibold text-slate-300">Change Admin Password</span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">New Password</label>
                      <input
                        type="password"
                        placeholder="Leave blank to keep current"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Confirm Password</label>
                      <input
                        type="password"
                        placeholder="Re-type new password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center space-x-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 text-xs font-bold rounded-xl transition shadow active:scale-95 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    <span>{saving ? 'Updating...' : 'Save Profile Changes'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Nginx VPS System Paths */}
            <div className="p-6 rounded-2xl bg-[#0f172a] border border-slate-800 space-y-5 shadow-xl">
              <div className="flex items-center space-x-2 text-teal-400">
                <FolderOpen className="h-5 w-5" />
                <h3 className="text-sm font-bold text-slate-100">Nginx System Directories (Ubuntu/Debian)</h3>
              </div>

              <form onSubmit={handleSaveNginxPaths} className="space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Main Nginx Configuration Directory</label>
                  <input
                    type="text"
                    value={settings.nginx_conf_dir || '/etc/nginx'}
                    onChange={e => setSettings({ ...settings, nginx_conf_dir: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Sites Available Directory</label>
                  <input
                    type="text"
                    value={settings.nginx_sites_available || '/etc/nginx/sites-available'}
                    onChange={e => setSettings({ ...settings, nginx_sites_available: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Sites Enabled Directory</label>
                  <input
                    type="text"
                    value={settings.nginx_sites_enabled || '/etc/nginx/sites-enabled'}
                    onChange={e => setSettings({ ...settings, nginx_sites_enabled: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Log Files Directory</label>
                  <input
                    type="text"
                    value={settings.nginx_log_dir || '/var/log/nginx'}
                    onChange={e => setSettings({ ...settings, nginx_log_dir: e.target.value })}
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono"
                  />
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center space-x-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-xl border border-slate-700 transition"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? 'Saving...' : 'Save Directory Settings'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
