/** "Primeros pasos" (Ajustes): green/red status per setup step. Pure, so the UI only paints it. */
export interface Facts {
  googleConfigured: boolean; googleLinked: boolean; songs: number;
  supabaseConfigured: boolean; signedIn: boolean;
  fn: 'unknown' | 'ok' | 'missing' | 'error'; hasKey: boolean;
}
export type StepStatus = 'ok' | 'bad' | 'pending';
export interface Step { id: string; title: string; status: StepStatus; hint: string }

export function buildChecklist(f: Facts): Step[] {
  const s = (id: string, title: string, ok: boolean, ready: boolean, hint: string): Step =>
    ({ id, title, status: ok ? 'ok' : ready ? 'bad' : 'pending', hint: ok ? '' : hint });
  return [
    s('google', 'Google configurado (cliente y carpetas)', f.googleConfigured, true, 'Falta VITE_GOOGLE_CLIENT_ID o las carpetas de Drive en la compilación. Revisa docs/puesta-en-marcha.md, paso 2.'),
    s('link', 'Cuenta de Google conectada', f.googleLinked, f.googleConfigured, 'Ve a Ajustes › Música y toca SINCRONIZAR MÚSICA; elige tu cuenta de Google.'),
    s('music', 'Música descargada en este dispositivo', f.songs > 0, f.googleLinked, 'Aún no hay canciones guardadas. Sincroniza y agrega MP3 a las carpetas MP3/MEMO y MP3/JAHZIEL.'),
    s('supabase', 'Supabase configurado (URL y clave pública)', f.supabaseConfigured, true, 'Crea el proyecto en supabase.com y guarda VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY como variables del repositorio (Settings › Secrets and variables › Actions › Variables).'),
    s('login', 'Sesión iniciada con tu correo', f.signedIn, f.supabaseConfigured, 'En Ajustes › Cuenta y respaldo escribe tu correo y abre el enlace que te llega, desde este mismo dispositivo.'),
    s('function', 'Función analyze-body desplegada', f.fn === 'ok', f.signedIn, f.fn === 'error' ? 'No se pudo consultar la función (¿sin conexión?). Reintenta.' : 'Despliega la función: supabase functions deploy analyze-body'),
    s('secret', 'Clave de Anthropic guardada en el servidor', f.fn === 'ok' && f.hasKey, f.fn === 'ok', 'Guárdala solo en Supabase: supabase secrets set ANTHROPIC_API_KEY=<tu clave>. Nunca va en la app ni en el repositorio.'),
  ];
}
