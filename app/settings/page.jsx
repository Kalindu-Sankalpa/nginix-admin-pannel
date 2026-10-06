'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { 
  Settings, 
  User, 
  Lock, 
  Save, 
  Check, 
  AlertCircle, 
  CheckCircle2,
  FolderOpen,
  Fingerprint,
  ScanFace,
  Plus,
  Trash2,
  Edit2,
  Laptop,
  Smartphone,
  Key,
  Download,
  Wifi,
  RefreshCw,
  HardDrive,
  Palette,
  Sun
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Toast } from '@/components/ui/toast';
import ThemeToggle from '@/components/ThemeToggle';
import { 
  parseCreationOptions, 
  serializeCredential, 
  isPasskeySupported 
} from '@/lib/webauthn-client';
import { promptPwaInstall } from '@/components/PwaRegister';

export default function SettingsPage() {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [passkeys, setPasskeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Profile Form
  const [adminName, setAdminName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Passkey Registration Dialog
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [newPasskeyDeviceName, setNewPasskeyDeviceName] = useState('');
  const [enrollingPasskey, setEnrollingPasskey] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(true);

  // Rename Passkey Dialog
  const [renameTarget, setRenameTarget] = useState(null);
  const [renamedDeviceName, setRenamedDeviceName] = useState('');
  const [renaming, setRenaming] = useState(false);

  // PWA Info State
  const [isStandalone, setIsStandalone] = useState(false);
  const [canInstallPwa, setCanInstallPwa] = useState(false);
  const [swActive, setSwActive] = useState(false);

  const showToast = (text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = async () => {
    try {
      const [resSettings, resPasskeys] = await Promise.all([
        fetch('/api/settings'),
        fetch('/api/auth/passkey/list')
      ]);

      if (resSettings.ok) {
        const sData = await resSettings.json();
        setUser(sData.user);
        setSettings(sData.settings || {});
        setAuditLogs(sData.auditLogs || []);
        if (sData.user) {
          setAdminName(sData.user.name);
        }
      }

      if (resPasskeys.ok) {
        const pData = await resPasskeys.json();
        setPasskeys(pData.passkeys || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    // Check passkey support
    isPasskeySupported().then(setPasskeySupported);

    // Detect standalone PWA mode
    if (typeof window !== 'undefined') {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;
      setIsStandalone(isStandaloneMode);

      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        setSwActive(true);
      }

      if (window.__pwaInstallPrompt) {
        setCanInstallPwa(true);
      }

      const handleInstallable = () => setCanInstallPwa(true);
      const handleInstalled = () => {
        setCanInstallPwa(false);
        setIsStandalone(true);
      };

      window.addEventListener('pwa-installable', handleInstallable);
      window.addEventListener('pwa-installed', handleInstalled);

      return () => {
        window.removeEventListener('pwa-installable', handleInstallable);
        window.removeEventListener('pwa-installed', handleInstalled);
      };
    }
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      showToast('Passwords do not match!', true);
      return;
    }

    setSaving(true);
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

      showToast('Profile updated successfully!');
      setNewPassword('');
      setConfirmPassword('');
      loadData();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNginxPaths = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update paths');

      showToast('Nginx system paths updated successfully!');
      loadData();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  // --- Passkey Enrolment ---
  const handleOpenEnrollDialog = () => {
    // Generate intelligent default device name based on platform
    let defaultName = 'Workstation Biometric';
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent;
      if (/iPhone|iPad/i.test(ua)) defaultName = 'Apple Face ID';
      else if (/Mac/i.test(ua)) defaultName = 'MacBook Touch ID';
      else if (/Android/i.test(ua)) defaultName = 'Android Biometrics';
      else if (/Windows/i.test(ua)) defaultName = 'Windows Hello Face/Fingerprint';
      else if (/Linux/i.test(ua)) defaultName = 'Linux Security Key / Biometric';
    }
    setNewPasskeyDeviceName(defaultName);
    setIsEnrollModalOpen(true);
  };

  const handleEnrollPasskey = async (e) => {
    e.preventDefault();
    setEnrollingPasskey(true);

    try {
      // 1. Request registration options from server
      const optRes = await fetch('/api/auth/passkey/register-options', { method: 'POST' });
      if (!optRes.ok) {
        const data = await optRes.json();
        throw new Error(data.error || 'Failed to get registration challenge');
      }

      const { options } = await optRes.json();
      const publicKey = parseCreationOptions(options);

      // 2. Trigger native WebAuthn biometric prompt
      const credential = await navigator.credentials.create({ publicKey });
      if (!credential) {
        throw new Error('Passkey creation was cancelled.');
      }

      // 3. Send serialized credential back to server for verification & persistence
      const serialized = serializeCredential(credential);
      const verifyRes = await fetch('/api/auth/passkey/register-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          response: serialized,
          deviceName: newPasskeyDeviceName.trim() || 'Biometric Authenticator',
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        throw new Error(verifyData.error || 'Failed to verify new passkey');
      }

      showToast(`Passkey "${newPasskeyDeviceName}" enrolled successfully!`);
      setIsEnrollModalOpen(false);
      loadData();
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        showToast('Passkey enrollment was cancelled or timed out.', true);
      } else {
        showToast(err.message, true);
      }
    } finally {
      setEnrollingPasskey(false);
    }
  };

  const handleDeletePasskey = async (passkeyId, deviceName) => {
    if (!confirm(`Are you sure you want to remove the passkey "${deviceName}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/auth/passkey/${passkeyId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete passkey');
      }

      showToast(`Passkey "${deviceName}" removed.`);
      loadData();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  const handleOpenRenameDialog = (p) => {
    setRenameTarget(p);
    setRenamedDeviceName(p.device_name);
  };

  const handleRenamePasskey = async (e) => {
    e.preventDefault();
    if (!renameTarget) return;

    setRenaming(true);
    try {
      const res = await fetch(`/api/auth/passkey/${renameTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceName: renamedDeviceName }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to rename passkey');
      }

      showToast('Passkey renamed successfully!');
      setRenameTarget(null);
      loadData();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      setRenaming(false);
    }
  };

  const handleClearPwaCache = async () => {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      showToast('PWA Offline Cache cleared. Reloading page...');
      setTimeout(() => window.location.reload(), 1000);
    }
  };

  const getDeviceIcon = (name) => {
    const lower = (name || '').toLowerCase();
    if (lower.includes('face')) return <ScanFace className="h-4 w-4 text-primary" />;
    if (lower.includes('touch') || lower.includes('finger')) return <Fingerprint className="h-4 w-4 text-primary" />;
    if (lower.includes('iphone') || lower.includes('android') || lower.includes('mobile')) return <Smartphone className="h-4 w-4 text-primary" />;
    if (lower.includes('key') || lower.includes('yubi')) return <Key className="h-4 w-4 text-amber-500" />;
    return <Laptop className="h-4 w-4 text-primary" />;
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 p-4 md:p-8 space-y-6 md:space-y-8 max-w-7xl mx-auto w-full">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center space-x-2">
                <Settings className="h-6 w-6 text-primary" />
                <span>System & Server Settings</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Manage biometric Passkeys, PWA standalone properties, administrator credentials, and Nginx directories
              </p>
            </div>
          </div>

          {toast && (
            <Toast
              message={toast.text}
              isError={toast.isError}
              onClose={() => setToast(null)}
            />
          )}

          {/* Section 1: Biometric Passkeys (WebAuthn / FIDO2) */}
          <Card className="border-border bg-card/90 shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border">
              <div className="space-y-1">
                <div className="flex items-center space-x-2 text-primary">
                  <Fingerprint className="h-5 w-5" />
                  <CardTitle className="text-base">Passkeys & Biometric Security</CardTitle>
                </div>
                <CardDescription>
                  Sign in instantly with Fingerprint (Touch ID, Windows Hello) or Face ID. Zero master password transmission over the wire.
                </CardDescription>
              </div>

              <Button
                variant="gradient"
                size="sm"
                onClick={handleOpenEnrollDialog}
                disabled={!passkeySupported}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                <span>Enroll New Passkey</span>
              </Button>
            </CardHeader>

            <CardContent className="pt-6 space-y-4">
              {!passkeySupported && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center space-x-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Your current browser or connection does not support the WebAuthn API (requires HTTPS or localhost).</span>
                </div>
              )}

              {passkeys.length === 0 ? (
                <div className="text-center py-8 rounded-2xl border border-dashed border-border p-6 space-y-3">
                  <div className="h-12 w-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mx-auto">
                    <ScanFace className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-foreground">No Passkeys Enrolled Yet</h4>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
                      Enrolling your Touch ID, Face ID, or Windows Hello lets you log in with a single biometric tap from your desktop or phone.
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleOpenEnrollDialog}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    <span>Register This Device Now</span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {passkeys.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-muted/30 border border-border flex items-center justify-between transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-center space-x-3.5">
                        <div className="h-10 w-10 rounded-xl bg-card border border-border flex items-center justify-center">
                          {getDeviceIcon(p.device_name)}
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="text-sm font-semibold text-foreground">{p.device_name}</span>
                            <Badge variant="outline" className="text-[9px] border-primary/30 text-primary py-0">
                              FIDO2 Passkey
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-3 text-[11px] text-muted-foreground mt-0.5">
                            <span>Enrolled: {new Date(p.created_at).toLocaleDateString()}</span>
                            <span>•</span>
                            <span>
                              {p.last_used_at
                                ? `Last Used: ${new Date(p.last_used_at).toLocaleDateString()}`
                                : 'Never used for login'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenRenameDialog(p)}
                          title="Rename Device"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeletePasskey(p.id, p.device_name)}
                          title="Delete Passkey"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Section 2: Appearance & Theme Engine */}
          <Card className="border-border bg-card/90 shadow-xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border gap-3">
              <div className="space-y-1">
                <div className="flex items-center space-x-2 text-foreground">
                  <Palette className="h-5 w-5 text-primary" />
                  <CardTitle className="text-base">Appearance & Theme Engine</CardTitle>
                </div>
                <CardDescription>
                  Switch between Grayscale Light, Dark, or automatic real-time synchronization with system OS preferences
                </CardDescription>
              </div>
              <ThemeToggle variant="segmented" />
            </CardHeader>
          </Card>

          {/* Section 3: PWA & Offline Engine Settings */}
          <Card className="border-border bg-card/90 shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border">
              <div className="space-y-1">
                <div className="flex items-center space-x-2 text-foreground">
                  <HardDrive className="h-5 w-5" />
                  <CardTitle className="text-base">Progressive Web App (PWA) Engine</CardTitle>
                </div>
                <CardDescription>
                  Standalone display properties, offline service worker caching, and installation status
                </CardDescription>
              </div>

              {canInstallPwa && (
                <Button variant="outline" size="sm" onClick={() => promptPwaInstall()}>
                  <Download className="h-4 w-4 mr-1.5" />
                  <span>Install PWA App</span>
                </Button>
              )}
            </CardHeader>

            <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase">Display Mode</span>
                <div className="flex items-center space-x-2">
                  <span className="text-base font-bold text-foreground">
                    {isStandalone ? 'Standalone App' : 'Browser Tab'}
                  </span>
                  <Badge variant={isStandalone ? 'success' : 'secondary'} className="text-[10px]">
                    {isStandalone ? 'Installed' : 'Web View'}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {isStandalone ? 'Running with custom OS window chrome' : 'Can be installed as standalone app'}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase">Service Worker</span>
                <div className="flex items-center space-x-2">
                  <span className="text-base font-bold text-foreground">
                    {swActive ? 'Active & Caching' : 'Supported'}
                  </span>
                  <Badge variant={swActive ? 'success' : 'warning'} className="text-[10px]">
                    {swActive ? 'v1.0 Ready' : 'Idle'}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Pre-caching shell and serving offline fallback (/offline)
                </p>
              </div>

              <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase">Offline Cache</span>
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-foreground">nginxpulse-cache-v1</span>
                </div>
                <div className="pt-1">
                  <Button variant="ghost" size="sm" onClick={handleClearPwaCache} className="h-7 px-2 text-xs text-primary">
                    <RefreshCw className="h-3 w-3 mr-1" />
                    <span>Clear Cache & Reload</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 3: Admin Profile & Nginx Directories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Admin Profile & Password */}
            <Card className="border-border bg-card/90 shadow-xl">
              <CardHeader className="pb-4 border-b border-border">
                <div className="flex items-center space-x-2 text-primary">
                  <User className="h-5 w-5" />
                  <CardTitle className="text-base">Administrator Profile & Password</CardTitle>
                </div>
                <CardDescription>
                  Configure display credentials and backup password access
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-6">
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="admin-email">Email Address</Label>
                    <Input
                      id="admin-email"
                      type="email"
                      disabled
                      value={user?.email || 'admin@masteracademy.lk'}
                      className="bg-muted/40 cursor-not-allowed text-muted-foreground"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="admin-name">Display Name</Label>
                    <Input
                      id="admin-name"
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                    />
                  </div>

                  <div className="pt-3 border-t border-border space-y-3">
                    <span className="text-xs font-semibold text-foreground">Change Master Password</span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="new-pw" className="text-[11px] text-muted-foreground">New Password</Label>
                        <Input
                          id="new-pw"
                          type="password"
                          placeholder="Leave blank to keep current"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="confirm-pw" className="text-[11px] text-muted-foreground">Confirm Password</Label>
                        <Input
                          id="confirm-pw"
                          type="password"
                          placeholder="Re-type new password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 flex justify-end">
                    <Button
                      type="submit"
                      variant="gradient"
                      loading={saving}
                      size="sm"
                    >
                      <Check className="h-4 w-4 mr-1.5" />
                      <span>{saving ? 'Updating...' : 'Save Profile Changes'}</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Nginx VPS System Paths */}
            <Card className="border-border bg-card/90 shadow-xl">
              <CardHeader className="pb-4 border-b border-border">
                <div className="flex items-center space-x-2 text-foreground">
                  <FolderOpen className="h-5 w-5" />
                  <CardTitle className="text-base">Nginx System Directories (Ubuntu/Debian)</CardTitle>
                </div>
                <CardDescription>
                  File paths where NginxPulse writes server blocks and reads runtime logs
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-6">
                <form onSubmit={handleSaveNginxPaths} className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Main Nginx Configuration Directory</Label>
                    <Input
                      type="text"
                      value={settings.nginx_conf_dir || '/etc/nginx'}
                      onChange={(e) => setSettings({ ...settings, nginx_conf_dir: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Sites Available Directory</Label>
                    <Input
                      type="text"
                      value={settings.nginx_sites_available || '/etc/nginx/sites-available'}
                      onChange={(e) => setSettings({ ...settings, nginx_sites_available: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Sites Enabled Directory</Label>
                    <Input
                      type="text"
                      value={settings.nginx_sites_enabled || '/etc/nginx/sites-enabled'}
                      onChange={(e) => setSettings({ ...settings, nginx_sites_enabled: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Log Files Directory</Label>
                    <Input
                      type="text"
                      value={settings.nginx_log_dir || '/var/log/nginx'}
                      onChange={(e) => setSettings({ ...settings, nginx_log_dir: e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="pt-3 flex justify-end">
                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      loading={saving}
                    >
                      <Save className="h-4 w-4 mr-1.5" />
                      <span>{saving ? 'Saving...' : 'Save Directory Settings'}</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      {/* Enroll Passkey Dialog */}
      <Dialog open={isEnrollModalOpen} onOpenChange={setIsEnrollModalOpen}>
        <DialogContent onClose={() => setIsEnrollModalOpen(false)}>
          <DialogHeader>
            <div className="flex items-center space-x-2">
              <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Fingerprint className="h-5 w-5" />
              </div>
              <DialogTitle>Enroll Biometric Passkey</DialogTitle>
            </div>
            <DialogDescription className="mt-2">
              Add your current device (Touch ID, Face ID, Windows Hello, or USB Key) to authenticate securely with zero passwords.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEnrollPasskey} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="device-name">Device Name / Label</Label>
              <Input
                id="device-name"
                type="text"
                required
                value={newPasskeyDeviceName}
                onChange={(e) => setNewPasskeyDeviceName(e.target.value)}
                placeholder="e.g. MacBook Pro Touch ID, iPhone Face ID"
              />
              <p className="text-[11px] text-muted-foreground">
                Give your device an identifiable name to recognize it in your security list.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-xs text-muted-foreground space-y-1.5">
              <p className="font-semibold text-foreground flex items-center gap-1.5">
                <ScanFace className="h-3.5 w-3.5 text-primary" />
                What happens next?
              </p>
              <p>
                When you click "Start Biometric Scan", your browser will display its native Touch ID / Face ID / Windows Hello prompt. Verify with your fingerprint or face to complete enrollment.
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsEnrollModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="gradient"
                size="sm"
                loading={enrollingPasskey}
              >
                <Fingerprint className="h-4 w-4 mr-1.5" />
                <span>{enrollingPasskey ? 'Scanning Biometrics...' : 'Start Biometric Scan'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Passkey Dialog */}
      <Dialog open={!!renameTarget} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent onClose={() => setRenameTarget(null)}>
          <DialogHeader>
            <DialogTitle>Rename Passkey Device</DialogTitle>
            <DialogDescription>
              Update the friendly label for this passkey authenticator.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRenamePasskey} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="rename-input">Device Name</Label>
              <Input
                id="rename-input"
                type="text"
                required
                value={renamedDeviceName}
                onChange={(e) => setRenamedDeviceName(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                loading={renaming}
              >
                Save Name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
