import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { DataProvider, ToastProvider } from './lib/store.jsx';
import App from './App.jsx';
import { CloudProvider } from './lib/sync.jsx';

createRoot(document.getElementById('root')).render(
  <DataProvider><ToastProvider><CloudProvider><App /></CloudProvider></ToastProvider></DataProvider>
);

// Điện thoại / trình duyệt: cài service worker để mở được khi mất mạng và thêm vào màn hình chính.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
