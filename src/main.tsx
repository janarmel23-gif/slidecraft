import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { startUiLanguage } from './i18n/uiLanguage';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
// Show the app in the language the user picked (menus and buttons only, never slide content).
startUiLanguage();
