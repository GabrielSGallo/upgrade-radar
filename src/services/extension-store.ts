import { browser } from 'wxt/browser';
import type { KeyValueStore } from './qe-client';

/** `KeyValueStore` backed by the extension's local storage. */
export function createExtensionStore(prefix = 'upgradeRadar:'): KeyValueStore {
  return {
    async get(key: string): Promise<unknown> {
      const storageKey = prefix + key;
      const result = await browser.storage.local.get(storageKey);
      return result[storageKey] ?? null;
    },
    async set(key: string, value: unknown): Promise<void> {
      await browser.storage.local.set({ [prefix + key]: value });
    },
  };
}
