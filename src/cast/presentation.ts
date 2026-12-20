/** Pure helpers for "Proyectar en la TV" (Presentation API: the browser lists the Cast TVs on the SAME Wi-Fi as the phone). */
export const RECEIVER_HASH = '#tv-espejo';

/** URL that the TV opens: this same app, in mirror (receiver) mode. */
export function receiverUrl(href: string): string {
  const u = new URL(href); u.hash = RECEIVER_HASH; u.search = '';
  return u.toString();
}
export const isReceiverHash = (hash: string) => hash === RECEIVER_HASH;

export type Availability = 'unsupported' | 'checking' | 'none' | 'some';
/** Text under the "BUSCAR TV" button. */
export function availabilityText(a: Availability): string {
  switch (a) {
    case 'unsupported': return 'Este navegador no puede buscar TV. Usa Chrome en Android, o el duplicado del sistema (abajo).';
    case 'checking': return 'Buscando TV en tu Wi-Fi…';
    case 'some': return 'Hay TV disponibles en tu Wi-Fi. Pulsa BUSCAR TV y elige una.';
    default: return 'No veo TV en esta Wi-Fi. Revisa que la TV y el celular estén en la misma red y que la TV tenga Chromecast integrado o Google TV.';
  }
}

export interface Snapshot { html: string; cls: string; theme: string; w: number | null; h: number | null }
export const isSnapshot = (x: unknown): x is Snapshot => !!x && typeof x === 'object' && typeof (x as Snapshot).html === 'string' && typeof (x as Snapshot).cls === 'string';

export interface CastEnv { supported: boolean; online: boolean; connType?: string; chrome: boolean; avail: Availability }
/** Concrete reasons why no TV shows up, most likely first. Pure so it can be tested. */
export function castHints(e: CastEnv): string[] {
  const h: string[] = [];
  if (!e.online) h.push('El celular no tiene conexión: conéctalo al Wi-Fi de la casa.');
  if (e.connType === 'cellular') h.push('El celular usa datos móviles: conéctalo al mismo Wi-Fi que la TV.');
  if (!e.chrome || !e.supported) h.push('Abre la app desde Chrome (no desde otro navegador ni desde una app de mensajes).');
  if (e.avail === 'none') {
    h.push('Wi-Fi: usa exactamente la misma red en ambos (no "Casa_5G" contra "Casa", ni la red de invitados).');
    h.push('Apaga VPN y "DNS privado" en el celular y deja la ubicación encendida.');
    h.push('TV: enciéndela del todo y activa Chromecast integrado / Google Cast en sus ajustes.');
    h.push('Router: desactiva "aislamiento de clientes / AP isolation" y deja activo mDNS/Bonjour.');
  }
  return h;
}
