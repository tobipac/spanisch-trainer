import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { installGlobalErrorLogging } from './app/errorLog.ts';
import { requestPersistentStorage } from './app/platform.ts';
import { initServiceWorker } from './app/update.ts';
import { trackViewportHeight } from './app/viewport.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { RotateHint } from './components/RotateHint.tsx';
import './index.css';

installGlobalErrorLogging();
trackViewportHeight();
initServiceWorker();
// Dauerhaften Speicher anfordern (iOS löscht sonst unter Umständen Website-Daten).
void requestPersistentStorage();

const root = document.getElementById('root');
if (!root) throw new Error('#root fehlt in index.html');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <RotateHint />
  </StrictMode>,
);
