import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { HomeLauncher } from './HomeLauncher';

const rootEl = document.getElementById('home-launcher');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <HomeLauncher />
    </StrictMode>,
  );
}

// Register SW in prompt mode on the home page too so offline launch works from `/`.
void import('virtual:pwa-register')
  .then(({ registerSW }) => {
    registerSW({ immediate: true });
  })
  .catch(() => undefined);
