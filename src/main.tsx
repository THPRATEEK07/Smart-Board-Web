import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find the root element to start the app.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
