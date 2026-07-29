import React, { useEffect } from 'react';
import { useAppState } from './hooks/useAppState';
import AppRouter from './components/layout/AppRouter';
import ModalManager from './components/layout/ModalManager';
import { syncAppIconsWithLogo } from './hooks/usePWAInstall';

/**
 * App.tsx - Main entry point
 * Logic is modularized into:
 * - useAppState: State management & Persistence
 * - AppRouter: View routing logic
 * - ModalManager: Global modals management
 */
export default function App() {
  const appState = useAppState();

  useEffect(() => {
    syncAppIconsWithLogo();
    window.addEventListener('storage', syncAppIconsWithLogo);
    window.addEventListener('company_logo_updated', syncAppIconsWithLogo);
    return () => {
      window.removeEventListener('storage', syncAppIconsWithLogo);
      window.removeEventListener('company_logo_updated', syncAppIconsWithLogo);
    };
  }, []);

  return (
    <>
      <AppRouter appState={appState} />
      <ModalManager appState={appState} />
    </>
  );
}
