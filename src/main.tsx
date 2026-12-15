import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ensureTemporal } from './calendar/temporal';
import './styles/app.css';
import { App } from './App';

ensureTemporal();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
