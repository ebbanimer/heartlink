import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './app/theme.css';
import './app/styles.css';
createRoot(document.getElementById('root')!).render(<App />);
if (
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1')
) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch(() => {});
  });
}
