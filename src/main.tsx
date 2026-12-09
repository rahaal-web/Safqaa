import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Demo Key Quota Defense (Tier 1 Listener)
const dispatchGmpQuotaEvent = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  dispatchGmpQuotaEvent();
};

const originalConsoleError = console.error;
console.error = (...args: unknown[]) => {
  if (
    args.some(
      (arg) =>
        typeof arg === 'string' &&
        (arg.includes('OverQuotaMapError') || arg.includes('QuotaExceededError'))
    )
  ) {
    dispatchGmpQuotaEvent();
  }
  originalConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service Worker registration failed:', err);
    });
  });
}
