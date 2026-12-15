import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './app/App';
import { applyTheme, systemTheme } from './app/theme';
import { startApp } from './store';

// Thème du système dès le premier rendu ; la préférence enregistrée prend le relais ensuite.
applyTheme(systemTheme());

// L'application s'affiche tout de suite (chargement borné à 10 s) ; la plateforme — tardive en
// artifact — se branche en parallèle. Rien n'est écrit au démarrage.
void startApp();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
