'use client';

import React, { useEffect, useState } from 'react';
import { Toast } from '@/components/ui/toast';

export default function PwaRegister() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    // 1. Service Worker registration
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((registration) => {
            // Check for updates
            registration.onupdatefound = () => {
              const installingWorker = registration.installing;
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    setToast({
                      message: 'New NginxPulse update available! Refresh to load.',
                      type: 'info'
                    });
                  }
                };
              }
            };
          })
          .catch((error) => {
            console.warn('[PWA] ServiceWorker registration failed:', error);
          });
      });
    }

    // 2. Intercept beforeinstallprompt for custom install banner/buttons
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.__pwaInstallPrompt = e;
      window.dispatchEvent(new CustomEvent('pwa-installable', { detail: { installPrompt: e } }));
    };

    const handleAppInstalled = () => {
      window.__pwaInstallPrompt = null;
      window.dispatchEvent(new CustomEvent('pwa-installed'));
      setToast({
        message: 'NginxPulse PWA installed successfully on your device!',
        type: 'success'
      });
    };

    // 3. Online/Offline network monitoring
    const handleOnline = () => {
      setToast({
        message: 'Network connection restored. Back online!',
        type: 'success'
      });
      window.dispatchEvent(new CustomEvent('pwa-online'));
    };

    const handleOffline = () => {
      setToast({
        message: 'You are now offline. Serving cached admin shell.',
        type: 'warning'
      });
      window.dispatchEvent(new CustomEvent('pwa-offline'));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}

// Utility export to trigger PWA installation from any component
export async function promptPwaInstall() {
  if (typeof window !== 'undefined' && window.__pwaInstallPrompt) {
    const promptEvent = window.__pwaInstallPrompt;
    promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      window.__pwaInstallPrompt = null;
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    }
    return outcome;
  }
  return null;
}
