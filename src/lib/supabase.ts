import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readConfig } from './config';

const config = readConfig();

/**
 * Client Supabase unique de l'app, ou null si l'app a été construite sans
 * configuration (l'écran « Configuration manquante » s'affiche alors).
 * La clé « anon » est publique par conception : les règles RLS protègent les données.
 */
export const supabase: SupabaseClient | null = config
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;
