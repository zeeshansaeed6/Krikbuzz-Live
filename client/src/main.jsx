import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App.jsx';
import { AuthProvider } from './hooks/useAuth.jsx';

const Showcase = lazy(() => import('./showcase/Showcase.jsx').then((m) => ({ default: m.Showcase })));
const page = location.pathname.replace(/\/$/, '');
const showcase = page === '/showcase';
const ResetPassword = lazy(() => import('./components/ResetPassword.jsx').then((m) => ({ default: m.ResetPassword })));

createRoot(document.getElementById('root')).render(
  showcase
    ? <Suspense fallback={null}><Showcase /></Suspense>
    : page === '/reset-password'
      ? <Suspense fallback={null}><ResetPassword /></Suspense>
      : <AuthProvider><App /></AuthProvider>
);

// Offline scorecard and wicket alerts need the service worker. Skipped in dev so it never serves stale files.
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
