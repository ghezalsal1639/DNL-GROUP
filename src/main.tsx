import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  // Register PWA service worker for Chrome installability and offline support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('PWA ServiceWorker registration failed: ', err);
      });
    });
  }

  // Clear any existing localStorage data completely
  try {
    window.localStorage.clear();
  } catch (e) {
    console.warn('Could not clear localStorage:', e);
  }

  // Redirect localStorage to sessionStorage to keep disk completely empty
  try {
    Object.defineProperty(window, 'localStorage', {
      value: window.sessionStorage,
      writable: true,
      configurable: true
    });
  } catch (e) {
    console.warn('Could not redirect localStorage to sessionStorage:', e);
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

