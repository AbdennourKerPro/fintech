import { readConfig } from './config';

describe('readConfig', () => {
  it('retourne null si une variable manque', () => {
    expect(readConfig({})).toBeNull();
    expect(readConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
    expect(readConfig({ VITE_SUPABASE_URL: ' ', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull();
  });

  it('retourne la configuration nettoyée', () => {
    expect(
      readConfig({ VITE_SUPABASE_URL: ' https://x.supabase.co ', VITE_SUPABASE_ANON_KEY: 'cle ' }),
    ).toEqual({ supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'cle' });
  });
});
