import { screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRadarMounter, ROOT_ID } from '../../src/content/mounter';
import type { AppDeps } from '../../src/ui/App';
import { gameDataFixture, memoryStore, reportFixture } from '../helpers';

function makeDeps(): AppDeps {
  return {
    language: 'en',
    prefs: memoryStore(),
    loadReport: vi.fn(() => Promise.resolve(reportFixture())),
    loadGameData: vi.fn(() => Promise.resolve(gameDataFixture())),
  };
}

const root = () => document.getElementById(ROOT_ID);

describe('createRadarMounter', () => {
  let mounter: ReturnType<typeof createRadarMounter> | undefined;

  afterEach(() => {
    mounter?.unmount();
  });

  it('mounts the panel on report pages only', async () => {
    mounter = createRadarMounter(makeDeps());

    mounter.sync('/live/upgradefinder');
    expect(root()).toBeNull();

    mounter.sync('/live/upgradereport/abc');
    expect(root()).toHaveClass('ur-root');
    expect(await screen.findByTestId('best-upgrade')).toBeInTheDocument();
  });

  it('keeps the same panel while the report does not change', async () => {
    const deps = makeDeps();
    mounter = createRadarMounter(deps);
    mounter.sync('/live/upgradereport/abc');
    const first = root();
    mounter.sync('/live/upgradereport/abc/');
    expect(root()).toBe(first);
    await screen.findByTestId('best-upgrade');
    expect(deps.loadReport).toHaveBeenCalledTimes(1);
  });

  it('remounts for a new report and removes the panel when leaving', async () => {
    const deps = makeDeps();
    mounter = createRadarMounter(deps);
    mounter.sync('/live/upgradereport/abc');
    mounter.sync('/live/upgradereport/def');
    expect(document.querySelectorAll(`#${ROOT_ID}`)).toHaveLength(1);
    await waitFor(() => {
      expect(deps.loadReport).toHaveBeenLastCalledWith('def', expect.any(AbortSignal));
    });

    mounter.sync('/live/upgradefinder');
    expect(root()).toBeNull();
  });

  it('can be unmounted safely more than once', () => {
    mounter = createRadarMounter(makeDeps());
    mounter.unmount();
    mounter.sync('/live/upgradereport/abc');
    mounter.unmount();
    mounter.unmount();
    expect(root()).toBeNull();
  });
});
