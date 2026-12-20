import type { AudioCache } from './cache';
import { planSync, type Profile, type RemoteFile } from './syncPlan';

export interface DriveClient {
  listFolder(folderId: string, profile: Profile): Promise<RemoteFile[]>;
  download(id: string, signal?: AbortSignal): Promise<Blob>;
}
export interface SyncProgress { done: number; total: number; usedBytes: number; current?: string }
export interface SyncResult { downloaded: number; removed: number; failed: { id: string; error: string }[] }

export class TokenExpiredError extends Error {
  code = 'TOKEN_EXPIRED' as const;
  constructor() { super('TOKEN_EXPIRED'); }
}

export async function syncMusic(
  drive: DriveClient, cache: AudioCache, folders: Record<Profile, string>, onProgress: (p: SyncProgress) => void,
): Promise<SyncResult> {
  await cache.requestPersistence();
  const profiles = Object.keys(folders) as Profile[];
  const remote = (await Promise.all(profiles.map((p) => drive.listFolder(folders[p], p)))).flat();
  const plan = planSync(remote, await cache.list());

  let removed = 0;
  for (const c of plan.remove) { await cache.remove(c.id); removed++; }

  const total = plan.download.length;
  const failed: SyncResult['failed'] = [];
  let done = 0;
  let used = await cache.usedBytes();
  onProgress({ done, total, usedBytes: used });
  for (const f of plan.download) {
    try {
      await cache.put(f, await drive.download(f.id));
    } catch (e) {
      if (e instanceof TokenExpiredError) throw e;
      failed.push({ id: f.id, error: e instanceof Error ? e.message : String(e) });
    }
    done++;
    used = await cache.usedBytes();
    onProgress({ done, total, usedBytes: used, current: f.name });
  }
  return { downloaded: total - failed.length, removed, failed };
}
