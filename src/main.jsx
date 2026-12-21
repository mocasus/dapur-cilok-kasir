import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/receipt.css';
import App from './App.jsx';

// Dynamic viewport height fallback for Huawei Browser, HarmonyOS WebView, and older iOS Safari without dvh support
function syncViewportHeight() {
  try {
    const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    if (h > 0) {
      document.documentElement.style.setProperty('--app-vh', `${h * 0.01}px`);
    }
  } catch {
    // ignore environments without visualViewport
  }
}

syncViewportHeight();
window.addEventListener('resize', syncViewportHeight);
window.addEventListener('orientationchange', syncViewportHeight);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncViewportHeight);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if (
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
