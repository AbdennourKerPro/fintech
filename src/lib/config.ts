/** Configuration lue au moment du build (variables VITE_*). */
export interface AppConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export function readConfig(env: Record<string, string | undefined> = import.meta.env): AppConfig | null {
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
  const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !supabaseAnonKey) return null;
  return { supabaseUrl, supabaseAnonKey };
}
