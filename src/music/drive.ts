import { TokenExpiredError, type DriveClient } from './sync';
import type { Profile, RemoteFile } from './syncPlan';

const API = 'https://www.googleapis.com/drive/v3';
const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const GIS = 'https://accounts.google.com/gsi/client';

let gisLoading: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if ((window as any).google?.accounts?.oauth2) return Promise.resolve();
  return gisLoading ??= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = GIS; s.async = true;
    s.onload = () => res();
    s.onerror = () => { gisLoading = null; rej(new Error('No se pudo cargar Google Identity Services (¿sin internet?)')); };
    document.head.appendChild(s);
  });
}

/** Opens Google's consent popup. The token lives only in memory (returned to the caller); it is never stored. */
export interface GoogleToken { token: string; expiresAt: number }
export async function requestAccessToken(clientId: string, opts: { silent?: boolean } = {}): Promise<GoogleToken> {
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = (window as any).google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (r: { access_token?: string; expires_in?: number | string; error?: string }) =>
        r.access_token ? resolve({ token: r.access_token, expiresAt: Date.now() + (Number(r.expires_in) || 3600) * 1000 }) : reject(new Error(r.error ?? 'Acceso a Drive denegado')),
      error_callback: (e: { type?: string }) => reject(new Error(e.type ?? 'Acceso a Drive cancelado')),
    });
    client.requestAccessToken({ prompt: opts.silent ? 'none' : '' });
  });
}

export function createDriveClient(token: string): DriveClient {
  const call = async (url: string, signal?: AbortSignal) => {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
    if (res.status === 401) throw new TokenExpiredError();
    if (!res.ok) throw new Error(`Drive respondió ${res.status}`);
    return res;
  };
  return {
    async listFolder(folderId: string, profile: Profile) {
      const out: RemoteFile[] = [];
      let pageToken = '';
      do {
        const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
        const fields = encodeURIComponent('nextPageToken,files(id,name,mimeType,modifiedTime,size)');
        const res = await call(`${API}/files?q=${q}&fields=${fields}&pageSize=200${pageToken ? `&pageToken=${pageToken}` : ''}`);
        const j = await res.json();
        for (const f of j.files ?? []) out.push({ id: f.id, name: f.name, mimeType: f.mimeType, modifiedTime: f.modifiedTime, size: f.size ? Number(f.size) : undefined, profile });
        pageToken = j.nextPageToken ?? '';
      } while (pageToken);
      return out;
    },
    async download(id, signal) {
      const res = await call(`${API}/files/${encodeURIComponent(id)}?alt=media`, signal);
      return res.blob();
    },
  };
}
