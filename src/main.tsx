import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { DataProvider } from './lib/data';
import { applyTheme, getSettings } from './lib/settings';
import './index.css';

applyTheme(getSettings());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DataProvider>
      <App />
    </DataProvider>
  </React.StrictMode>,
);

// Service worker: only in the real PWA build (the single-file preview has none).
if (typeof __SINGLE__ === 'undefined' && import.meta.env.PROD && 'serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}
