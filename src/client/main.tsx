import React from 'react';
import ReactDOM from 'react-dom/client';
import { initThemePreference } from './LiquidTheme';
import { restoreCachedLogoPalette } from './logo-palette';
import App from './App';
import './styles.css';

initThemePreference();
restoreCachedLogoPalette();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
