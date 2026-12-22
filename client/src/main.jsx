import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App.jsx';
import { AuthProvider } from './hooks/useAuth.jsx';

createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <App />
  </AuthProvider>
);

// Offline scorecard and wicket alerts need the service worker. Skipped in dev so it never serves stale files.
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
