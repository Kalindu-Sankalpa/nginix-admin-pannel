'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { 
  Server, 
  Lock, 
  Mail, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  Fingerprint, 
  ScanFace, 
  Download, 
  KeyRound,
  CheckCircle2
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { 
  parseRequestOptions, 
  serializeCredential, 
  isPasskeySupported,
  isConditionalGetSupported 
} from '@/lib/webauthn-client';
import { promptPwaInstall } from '@/components/PwaRegister';
import ThemeToggle from '@/components/ThemeToggle';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination = searchParams?.get('from') || '/dashboard';
  const [authMethod, setAuthMethod] = useState('password');
  const [email, setEmail] = useState('admin@masteracademy.lk');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [error, setError] = useState(null);
  const [passkeyAvailable, setPasskeyAvailable] = useState(true);
  const [canInstallPwa, setCanInstallPwa] = useState(false);

  const autofillAbortRef = useRef(null);

  // Check passkey capability and setup conditional autofill
  useEffect(() => {
    async function checkCapabilities() {
      const supported = await isPasskeySupported();
      setPasskeyAvailable(supported);
      if (!supported) {
        setAuthMethod('password');
        return;
      }

      // Initialize Conditional UI (Autofill) on load
      const conditionalSupported = await isConditionalGetSupported();
      if (conditionalSupported) {
        try {
          autofillAbortRef.current = new AbortController();
          const res = await fetch('/api/auth/passkey/auth-options');
          if (res.ok) {
            const data = await res.json();
            const publicKey = parseRequestOptions(data.options);
            const credential = await navigator.credentials.get({
              publicKey,
              signal: autofillAbortRef.current.signal,
              mediation: 'conditional',
            });

            if (credential) {
              await verifyPasskeyCredential(credential);
            }
          }
        } catch (err) {
          // Expected when aborted or cancelled
          if (!['NotAllowedError', 'AbortError'].includes(err.name)) {
            console.debug('Conditional autofill:', err);
          }
        }
      }
    }

    checkCapabilities();

    // Check if PWA install prompt is ready
    if (typeof window !== 'undefined' && window.__pwaInstallPrompt) {
      setCanInstallPwa(true);
    }
    const handleInstallable = () => setCanInstallPwa(true);
    const handleInstalled = () => setCanInstallPwa(false);

    window.addEventListener('pwa-installable', handleInstallable);
    window.addEventListener('pwa-installed', handleInstalled);

    return () => {
      if (autofillAbortRef.current) {
        autofillAbortRef.current.abort();
      }
      window.removeEventListener('pwa-installable', handleInstallable);
      window.removeEventListener('pwa-installed', handleInstalled);
    };
  }, []);

  const verifyPasskeyCredential = async (credential) => {
    const serialized = serializeCredential(credential);
    const verifyRes = await fetch('/api/auth/passkey/auth-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ response: serialized }),
    });

    if (verifyRes.status === 404) {
      // Signal unknown credential if supported
      if (typeof window !== 'undefined' && window.PublicKeyCredential?.signalUnknownCredential) {
        try {
          await window.PublicKeyCredential.signalUnknownCredential({
            rpId: window.location.hostname,
            credentialId: serialized.id,
          });
        } catch (e) {}
      }
      throw new Error('This passkey is not enrolled on this server.');
    }

    const data = await verifyRes.json();
    if (!verifyRes.ok) {
      throw new Error(data.error || 'Passkey verification failed.');
    }

    router.push(destination);
  };

  const handlePasskeyLogin = async () => {
    setPasskeyLoading(true);
    setError(null);

    // Abort ongoing conditional get to prevent prompt collisions
    if (autofillAbortRef.current) {
      autofillAbortRef.current.abort();
      autofillAbortRef.current = new AbortController();
    }

    try {
      // 1. Fetch challenge options
      const optRes = await fetch('/api/auth/passkey/auth-options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email || undefined }),
      });

      if (!optRes.ok) {
        throw new Error('Could not initialize Passkey request with server.');
      }

      const { options } = await optRes.json();
      const publicKey = parseRequestOptions(options);

      // 2. Trigger native biometric prompt (Fingerprint / Face ID / Windows Hello)
      const credential = await navigator.credentials.get({
        publicKey,
        signal: autofillAbortRef.current?.signal,
      });

      if (!credential) {
        throw new Error('No credential selected.');
      }

      // 3. Verify on server
      await verifyPasskeyCredential(credential);
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setError('Passkey prompt was cancelled or timed out.');
      } else {
        setError(err.message || 'Passkey authentication failed.');
      }
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials');
      }

      router.push(destination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInstallClick = async () => {
    await promptPwaInstall();
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Top right theme toggle */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Background subtle neutral glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-muted/20 blur-[140px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        {/* Header / Branding */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-primary text-primary-foreground shadow-md mb-2">
            <Server className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center justify-center gap-2">
              <span>NginxPulse</span>
              <Badge variant="outline" className="text-[10px] uppercase font-bold border-border text-foreground">
                PWA
              </Badge>
            </h1>
            <p className="text-xs text-muted-foreground mt-1">Master Academy VPS & Reverse Proxy Admin</p>
          </div>
        </div>

        {/* PWA Install Banner (if installable) */}
        {canInstallPwa && (
          <div className="p-3 rounded-xl bg-card border border-primary/30 shadow-lg flex items-center justify-between animate-in fade-in">
            <div className="flex items-center space-x-2.5">
              <Download className="h-4 w-4 text-primary shrink-0" />
              <div className="text-left">
                <p className="text-xs font-semibold text-foreground">Install NginxPulse App</p>
                <p className="text-[10px] text-muted-foreground">Standalone desktop & mobile experience</p>
              </div>
            </div>
            <Button size="sm" variant="default" onClick={handleInstallClick}>
              Install
            </Button>
          </div>
        )}

        {/* Main Authentication Card */}
        <Card className="border-border bg-card/95 shadow-2xl backdrop-blur-xl">
          <CardHeader className="pb-4">
            <Tabs value={authMethod} onValueChange={setAuthMethod} className="w-full">
              <TabsList className="grid grid-cols-2 w-full">
                <TabsTrigger value="passkey" className="text-xs">
                  <Fingerprint className="h-3.5 w-3.5 mr-1.5" />
                  <span>Passkey (Biometric)</span>
                </TabsTrigger>
                <TabsTrigger value="password" className="text-xs">
                  <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                  <span>Password</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-destructive/15 border border-destructive/30 text-destructive text-xs flex items-center space-x-2 animate-in fade-in">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {authMethod === 'passkey' ? (
              <div className="space-y-5 text-center py-2">
                <div className="p-6 rounded-2xl bg-muted/30 border border-border/80 flex flex-col items-center justify-center space-y-3">
                  <div className="h-16 w-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary relative">
                    <ScanFace className="h-8 w-8" />
                    <Fingerprint className="h-4 w-4 absolute bottom-1 right-1 text-primary" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-foreground">Fast Passwordless Sign-In</h4>
                    <p className="text-xs text-muted-foreground max-w-xs">
                      Authenticate instantly with your device biometrics (Touch ID, Face ID, Windows Hello).
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <Button
                    variant="gradient"
                    size="lg"
                    className="w-full text-xs font-bold py-6"
                    onClick={handlePasskeyLogin}
                    loading={passkeyLoading}
                  >
                    <Fingerprint className="h-4 w-4 mr-2" />
                    <span>{passkeyLoading ? 'Verifying Biometrics...' : 'Sign In with Passkey / Face ID'}</span>
                  </Button>

                  <p className="text-[11px] text-muted-foreground">
                    FIDO2 / WebAuthn cryptographically secure • Zero password leakage
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Administrator Email</Label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-muted-foreground absolute left-3.5 top-3" />
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="username webauthn"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@masteracademy.lk"
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Master Password</Label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-muted-foreground absolute left-3.5 top-3" />
                    <Input
                      id="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="pl-10"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="gradient"
                  size="lg"
                  className="w-full"
                  loading={loading}
                >
                  <span>{loading ? 'Authenticating...' : 'Sign In with Password'}</span>
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="flex items-center justify-between border-t border-border/60 pt-4 text-xs text-muted-foreground">
            <span className="flex items-center space-x-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Zero-Downtime Safe Engine</span>
            </span>
            <span className="text-[11px]">v1.0 PWA</span>
          </CardFooter>
        </Card>

        {/* Device support note */}
        <div className="text-center text-[11px] text-muted-foreground">
          Supports Chrome, Safari, Edge & Firefox on macOS, iOS, Windows, Android & Linux.
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
