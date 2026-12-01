import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './lib/auth';
import { supabase } from './lib/supabase';
import '@fontsource-variable/mona-sans';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App configured={supabase !== null} />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
