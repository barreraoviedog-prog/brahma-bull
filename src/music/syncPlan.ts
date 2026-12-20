export type Profile = 'memo' | 'jahziel';

export interface RemoteFile { id: string; name: string; modifiedTime: string; mimeType: string; size?: number; profile: Profile }
export interface CachedFile { id: string; modifiedTime: string; profile: Profile }
export interface SyncPlan { download: RemoteFile[]; keep: CachedFile[]; remove: CachedFile[] }

const AUDIO_EXT = /\.(mp3|m4a)$/i;
const AUDIO_MIME = new Set(['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/m4a']);

export function isAudioFile(f: { name: string; mimeType: string }): boolean {
  return AUDIO_EXT.test(f.name) || AUDIO_MIME.has(f.mimeType);
}

export function planSync(remote: RemoteFile[], cached: CachedFile[]): SyncPlan {
  const audio = remote.filter(isAudioFile);
  const cachedById = new Map(cached.map((c) => [c.id, c]));
  const remoteIds = new Set(audio.map((f) => f.id));
  const download: RemoteFile[] = [];
  const keep: CachedFile[] = [];
  for (const f of audio) {
    const c = cachedById.get(f.id);
    if (c && c.modifiedTime === f.modifiedTime) keep.push(c);
    else download.push(f);
  }
  const remove = cached.filter((c) => !remoteIds.has(c.id));
  return { download, keep, remove };
}
