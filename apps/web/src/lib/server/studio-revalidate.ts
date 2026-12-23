import { getWriteClient } from './sanity-write';
import { isCommerceMock } from './env';
import { purgePaths } from './revalidate';

export const STUDIO_REVALIDATE_ID = 'siteRevalidate.pending';
export const STUDIO_REVALIDATE_DELAY_MS = 5 * 60 * 1000;

const IMMEDIATE_TYPES = new Set(['product', 'collection']);

export type PendingRevalidate = {
  _id: string;
  _rev?: string;
  pendingAt?: string;
  paths?: string[];
};

export function delayStudioRevalidate(type: string | undefined): boolean {
  return Boolean(type) && !IMMEDIATE_TYPES.has(type!);
}

export function readyToFlush(pendingAt: string | undefined, nowMs: number): boolean {
  if (!pendingAt) return false;
  const at = Date.parse(pendingAt);
  return Number.isFinite(at) && nowMs - at >= STUDIO_REVALIDATE_DELAY_MS;
}

export function mergePaths(existing: string[] | undefined, next: string[]): string[] {
  return [...new Set([...(existing || []), ...next].filter(Boolean))];
}

export async function queueStudioRevalidate(paths: string[]): Promise<boolean> {
  if (!paths.length || isCommerceMock()) return false;
  try {
    const client = getWriteClient();
    const current = await client.getDocument<PendingRevalidate>(STUDIO_REVALIDATE_ID);
    await client.createOrReplace({
      _id: STUDIO_REVALIDATE_ID,
      _type: 'siteRevalidate',
      pendingAt: new Date().toISOString(),
      paths: mergePaths(current?.paths, paths),
    });
    return true;
  } catch {
    return false;
  }
}

export async function flushStudioRevalidate(nowMs = Date.now()): Promise<{
  flushed: boolean;
  revalidated: string[];
}> {
  if (isCommerceMock()) return { flushed: false, revalidated: [] };
  const client = getWriteClient();
  const current = await client.getDocument<PendingRevalidate>(STUDIO_REVALIDATE_ID);
  if (!current || !readyToFlush(current.pendingAt, nowMs)) {
    return { flushed: false, revalidated: [] };
  }
  const paths = mergePaths(current.paths, []);
  const revalidated = paths.length ? await purgePaths(paths) : [];
  try {
    const latest = await client.getDocument<PendingRevalidate>(STUDIO_REVALIDATE_ID);
    if (latest?._rev && current._rev && latest._rev !== current._rev) {
      return { flushed: true, revalidated };
    }
    await client.delete(STUDIO_REVALIDATE_ID);
  } catch {
    /* a newer Studio change arrived; the next cron will catch it */
  }
  return { flushed: true, revalidated };
}
