import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App.tsx';
import { SeasonalProvider } from './components/SeasonalProvider';

if ('serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <SeasonalProvider>
    <App />
  </SeasonalProvider>
);
