import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { createExtensionStore } from '../../src/services/extension-store';

describe('createExtensionStore', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('round-trips values under a prefixed key', async () => {
    const store = createExtensionStore('test:');
    await store.set('prefs', { tab: 'slots' });
    expect(await store.get('prefs')).toEqual({ tab: 'slots' });
    expect(await fakeBrowser.storage.local.get('test:prefs')).toEqual({
      'test:prefs': { tab: 'slots' },
    });
  });

  it('returns null for a missing key', async () => {
    expect(await createExtensionStore().get('missing')).toBeNull();
  });
});
