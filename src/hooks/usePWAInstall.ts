import { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export async function syncAppIconsWithLogo() {
  if (typeof window === 'undefined') return;
  
  const logo = localStorage.getItem('company_logo');
  
  const updateLink = (rel: string, href: string) => {
    let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement;
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
  };

  if (logo) {
    updateLink('icon', logo);
    updateLink('shortcut icon', logo);
    updateLink('apple-touch-icon', logo);
  } else {
    updateLink('icon', '/favicon-32x32.png');
    updateLink('shortcut icon', '/favicon-32x32.png');
    updateLink('apple-touch-icon', '/apple-touch-icon.png');
  }

  // Ensure manifest always points to standard /manifest.json for PWABuilder
  updateLink('manifest', '/manifest.json');
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);

  useEffect(() => {
    syncAppIconsWithLogo();
    window.addEventListener('storage', syncAppIconsWithLogo);
    window.addEventListener('company_logo_updated', syncAppIconsWithLogo);

    // Check if app is already running in standalone mode (installed PWA)
    const checkInstalled = () => {
      const isStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                           (window.navigator as any).standalone === true || 
                           document.referrer.includes('android-app://');
      setIsInstalled(!!isStandalone);
    };

    checkInstalled();
    
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent Chrome 67 and earlier from automatically showing the prompt
      e.preventDefault();
      // Stash the event so it can be triggered later.
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('storage', syncAppIconsWithLogo);
      window.removeEventListener('company_logo_updated', syncAppIconsWithLogo);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const installApp = async () => {
    if (!deferredPrompt) return false;
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return outcome === 'accepted';
    } catch (err) {
      console.error('Error prompting install:', err);
      return false;
    }
  };

  return { isInstallable: !!deferredPrompt, isInstalled, installApp };
}
