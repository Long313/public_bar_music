import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './index.css';
import { DEBUG } from './debug/flags';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// debug tools (window.__pbm + F9 panel) exist only in dev and QA builds; the production bundle drops this branch
if (DEBUG) import('./debug/DebugTools').then((m) => m.installWindowApi());
