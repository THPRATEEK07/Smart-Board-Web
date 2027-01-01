import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '../index.css';
import { SlideMakerApp } from './SlideMakerApp';

registerSW({ immediate: false });

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <SlideMakerApp />
    </StrictMode>,
  );
}
