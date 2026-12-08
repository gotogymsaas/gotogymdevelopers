import * as identity from '../services/identity.service';

/**
 * Short-lived cache of the central access token derived for a person, so a burst of tool calls does one
 * server-to-server exchange instead of one per call. Entries live seconds, are kept only in memory and never leave the process.
 */
const TTL_MS = 60_000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { access: string; expires: number }>();

export async function centralAccessFor(subject: string): Promise<string> {
  const now = Date.now();
  const hit = cache.get(subject);
  if (hit && hit.expires > now) return hit.access;
  const { access } = await identity.centralSession(subject);
  if (cache.size >= MAX_ENTRIES) {
    for (const [key, entry] of cache) if (entry.expires <= now) cache.delete(key);
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  }
  cache.set(subject, { access, expires: now + TTL_MS });
  return access;
}

export const clearCentralAccessCache = () => cache.clear();
