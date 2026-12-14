import { extractGameData, isUsableGameData } from '../core/game-data';
import { parseReport, ReportNotFoundError } from '../core/report';
import type { GameData, UpgradeReport } from '../core/types';

export const QE_ORIGIN = 'https://questionablyepic.com';
export const REPORT_ENDPOINT = `${QE_ORIGIN}/api/getUpgradeReport.php`;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Persistent storage. Values come back as `unknown` on purpose: whatever was
 * stored by an older version (or corrupted) must be validated before use.
 */
export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

const abortReason = (signal: AbortSignal): Error =>
  signal.reason instanceof Error ? signal.reason : new Error('Aborted');

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(abortReason(signal));
      },
      { once: true },
    );
  });

export interface FetchReportOptions {
  fetch?: FetchLike;
  signal?: AbortSignal;
  /**
   * Waits between attempts. A freshly generated report is saved by QE Live
   * in the background, so the first reads can return "Report not found".
   */
  retryDelays?: readonly number[];
}

export const DEFAULT_RETRY_DELAYS = [500, 1000, 2000, 3000, 5000] as const;

export async function fetchReport(
  reportId: string,
  { fetch = globalThis.fetch, signal, retryDelays = DEFAULT_RETRY_DELAYS }: FetchReportOptions = {},
): Promise<UpgradeReport> {
  const url = `${REPORT_ENDPOINT}?reportID=${encodeURIComponent(reportId)}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { signal: signal ?? null, credentials: 'omit' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return parseReport(await response.json(), reportId);
    } catch (error) {
      if (signal?.aborted) throw error;
      const retryable =
        error instanceof ReportNotFoundError ||
        error instanceof TypeError ||
        (error instanceof Error && error.message.startsWith('HTTP 5'));
      const delay = retryDelays[attempt];
      if (!retryable || delay === undefined) throw error;
      await sleep(delay, signal);
    }
  }
}

const BUNDLE_PATTERN = /\/static\/js\/main\.[^/?#]+\.js(?:[?#]|$)/;

/**
 * Finds QE Live's main bundle. Cloudflare's Rocket Loader rewrites and
 * re-inserts the page's scripts, so the `<script>` tag can be briefly
 * missing; the browser's list of loaded resources is checked as well.
 */
export function findBundleUrl(
  doc: Document,
  loadedResources: () => readonly string[] = () =>
    performance.getEntriesByType('resource').map((entry) => entry.name),
): string | null {
  const scripts = Array.from(doc.querySelectorAll<HTMLScriptElement>('script[src]'));
  const fromScript = scripts.map((s) => s.src).find((src) => BUNDLE_PATTERN.test(src));
  if (fromScript) return fromScript;
  return loadedResources().find((url) => BUNDLE_PATTERN.test(url)) ?? null;
}

export interface WaitForBundleOptions {
  signal?: AbortSignal;
  /** Total time to keep looking, in ms. */
  timeout?: number;
  interval?: number;
  find?: () => string | null;
}

/** Polls for the bundle URL while QE Live finishes loading its scripts. */
export async function waitForBundleUrl({
  signal,
  timeout = 5000,
  interval = 250,
  find = () => findBundleUrl(document),
}: WaitForBundleOptions = {}): Promise<string | null> {
  for (let waited = 0; ; waited += interval) {
    const url = find();
    if (url || waited >= timeout) return url;
    await sleep(interval, signal);
  }
}

export const CACHE_KEY = 'gameData';
/** Bump when the shape of `GameData` changes, to ignore older caches. */
export const CACHE_SCHEMA = 1;

interface CachedGameData {
  schema: number;
  locale: string;
  data: GameData;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** True when `value` is a cache entry for this bundle, locale and schema. */
export function isValidCache(
  value: unknown,
  bundleUrl: string,
  locale: string,
): value is CachedGameData {
  if (!isRecord(value) || value.schema !== CACHE_SCHEMA || value.locale !== locale) return false;
  const { data } = value;
  return (
    isRecord(data) &&
    data.version === bundleUrl &&
    isRecord(data.items) &&
    isRecord(data.raids) &&
    isRecord(data.dungeons) &&
    isRecord(data.itemNames)
  );
}

export interface LoadGameDataOptions {
  bundleUrl: string;
  locale: string;
  cache: KeyValueStore;
  fetch?: FetchLike;
  signal?: AbortSignal;
  /** Told why item data is degraded; nothing here is fatal to the panel. */
  onWarning?: (message: string, cause?: unknown) => void;
}

/**
 * Returns item data for the given QE Live build, from cache when possible.
 * The bundle URL contains a content hash, so it doubles as the version.
 * Returns null when the data can't be read; the UI then falls back to ids.
 */
export async function loadGameData({
  bundleUrl,
  locale,
  cache,
  fetch = globalThis.fetch,
  signal,
  onWarning = () => undefined,
}: LoadGameDataOptions): Promise<GameData | null> {
  try {
    const cached = await cache.get(CACHE_KEY);
    if (isValidCache(cached, bundleUrl, locale)) return cached.data;
  } catch (error) {
    // A broken cache entry is not fatal; read the bundle again.
    onWarning('could not read the cache', error);
  }

  try {
    const response = await fetch(bundleUrl, { signal: signal ?? null });
    if (!response.ok) {
      onWarning(`bundle request failed with HTTP ${response.status}`);
      return null;
    }
    const data = extractGameData(await response.text(), bundleUrl, locale);
    if (!isUsableGameData(data)) {
      onWarning('no item database found in the bundle');
      return null;
    }
    const entry: CachedGameData = { schema: CACHE_SCHEMA, locale, data };
    await cache.set(CACHE_KEY, entry).catch((error: unknown) => {
      onWarning('could not cache item data', error);
    });
    return data;
  } catch (error) {
    if (signal?.aborted) throw error;
    onWarning('could not load item data', error);
    return null;
  }
}
