import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from '@/components/ui/sonner';

import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    {/* Toasts globaux (succès / erreur / info) — position bottom-right */}
    <Toaster position="bottom-right" richColors closeButton />
  </StrictMode>
);
