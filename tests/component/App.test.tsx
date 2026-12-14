import { render, screen, waitFor, within } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { GameData, UpgradeReport } from '../../src/core/types';
import { App, type AppDeps } from '../../src/ui/App';
import { PREFS_KEY } from '../../src/ui/preferences';
import { TOP_LIMIT } from '../../src/ui/Panel';
import { gameDataFixture, makeUpgrade, memoryStore, reportFixture } from '../helpers';

function setup(overrides: Partial<AppDeps> = {}, reportId = 'testreport01') {
  const deps: AppDeps = {
    language: 'en-US',
    prefs: memoryStore(),
    loadReport: vi.fn(() => Promise.resolve(reportFixture())),
    loadGameData: vi.fn(() => Promise.resolve(gameDataFixture())),
    ...overrides,
  };
  const user = userEvent.setup();
  const view = render(<App reportId={reportId} deps={deps} />);
  return { deps, user, ...view };
}

const bestCard = () => screen.findByTestId('best-upgrade');

describe('App', () => {
  it('shows a loading state, then the best upgrade', async () => {
    setup();
    expect(screen.getByRole('status')).toHaveTextContent('Reading your report…');

    const card = await bestCard();
    expect(within(card).getByRole('link', { name: 'Chausses of Unbound Rancor' })).toHaveAttribute(
      'href',
      'https://www.wowhead.com/item=271878',
    );
    expect(card).toHaveTextContent('+2.04%');
    expect(card).toHaveTextContent('Legs · ilvl 344 · Mythic');
    expect(card).toHaveTextContent("Ula'tek · Venomous Abyss");
    expect(screen.getByText('Testadin · Holy Paladin')).toBeInTheDocument();
  });

  it('loads the report requested by id', async () => {
    const { deps } = setup({}, 'another');
    await bestCard();
    expect(deps.loadReport).toHaveBeenCalledWith('another', expect.any(AbortSignal));
  });

  it('ranks the top upgrades', async () => {
    setup();
    await bestCard();
    const rows = screen.getAllByTestId('upgrade-row');
    expect(rows.map((row) => within(row).getByRole('link').textContent)).toEqual([
      'Chausses of Unbound Rancor',
      'Altar Keeper’s Ring',
      'Drum of Renewed Bonds',
      'Aqirbane Reliquary',
    ]);
  });

  it(`limits the top list to ${TOP_LIMIT} upgrades`, async () => {
    const report: UpgradeReport = {
      ...reportFixture(),
      results: Array.from({ length: TOP_LIMIT + 5 }, (_, i) => ({
        item: 500 + i,
        level: 300,
        percDiff: i + 1,
        rawDiff: i,
        dropLoc: 'Raid' as const,
        dropType: 'drop' as const,
        dropDifficulty: 3,
      })),
    };
    setup({ loadReport: () => Promise.resolve(report) });
    await bestCard();
    expect(screen.getAllByTestId('upgrade-row')).toHaveLength(TOP_LIMIT);
  });

  it('switches between the top, source and slot views', async () => {
    const { user } = setup();
    await bestCard();

    await user.click(screen.getByRole('tab', { name: 'By source' }));
    expect(screen.getByRole('tab', { name: 'By source' })).toHaveAttribute('aria-selected', 'true');
    const sources = screen.getAllByTestId('source-row');
    expect(sources[0]).toHaveTextContent("Ula'tek · Venomous Abyss");
    expect(sources[0]).toHaveTextContent('Raid · 2 upgrades');
    expect(sources.at(-1)).toHaveTextContent('Delves · 1 upgrade');

    await user.click(screen.getByRole('tab', { name: 'By slot' }));
    const slots = screen.getAllByTestId('upgrade-row');
    expect(slots.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Legs'),
      expect.stringContaining('Finger'),
      expect.stringContaining('Trinket'),
      expect.stringContaining('Neck'),
    ]);
  });

  it('filters by content and drop type, and remembers the choice', async () => {
    const prefs = memoryStore();
    const { user } = setup({ prefs });
    await bestCard();

    await user.click(screen.getByRole('button', { name: 'Raid' }));
    expect(screen.getByRole('button', { name: 'Raid' })).toHaveAttribute('aria-pressed', 'false');
    expect(await bestCard()).toHaveTextContent('Altar Keeper’s Ring');

    await user.click(screen.getByRole('button', { name: 'Upgraded bonus roll' }));
    expect(await bestCard()).toHaveTextContent('Altar Keeper’s Ring');
    expect(screen.getByRole('link', { name: 'Charged Sandstone Band' })).toBeInTheDocument();

    expect(prefs.data.get(PREFS_KEY)).toMatchObject({
      options: {
        contents: ['Dungeon', 'Crafted', 'Delves', 'Other'],
        dropTypes: ['drop', 'bonus'],
      },
    });
  });

  it('only offers content types present in the report', async () => {
    setup();
    await bestCard();
    expect(screen.getByRole('button', { name: 'Mythic+' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Other' })).not.toBeInTheDocument();
  });

  it('explains when no upgrade matches the filters', async () => {
    const { user } = setup();
    await bestCard();
    for (const name of ['Raid', 'Mythic+', 'Crafted', 'Delves']) {
      await user.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText('No upgrades match your filters.')).toBeInTheDocument();
    expect(screen.queryByTestId('best-upgrade')).not.toBeInTheDocument();
  });

  it('restores saved preferences', async () => {
    const prefs = memoryStore({ [PREFS_KEY]: { tab: 'slots' } });
    setup({ prefs });
    await bestCard();
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'By slot' })).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('minimizes to a pill that still shows the best upgrade', async () => {
    const prefs = memoryStore();
    const { user } = setup({ prefs });
    await bestCard();

    await user.click(screen.getByRole('button', { name: 'Minimize' }));
    const pill = screen.getByRole('button', { name: 'Show Upgrade Radar' });
    expect(pill).toHaveTextContent('+2.04%');
    expect(screen.queryByTestId('best-upgrade')).not.toBeInTheDocument();
    expect(prefs.data.get(PREFS_KEY)).toMatchObject({ minimized: true });

    await user.click(pill);
    expect(await bestCard()).toBeInTheDocument();
  });

  it('shows the pill without a percentage while loading', () => {
    setup({
      prefs: memoryStore({ [PREFS_KEY]: { minimized: true } }),
      loadReport: () => new Promise<UpgradeReport>(() => undefined),
    });
    return waitFor(() => {
      expect(screen.getByRole('button', { name: 'Show Upgrade Radar' })).toHaveTextContent(
        /^◎Upgrade Radar$/,
      );
    });
  });

  it('still ranks upgrades when item data is unavailable', async () => {
    setup({ loadGameData: () => Promise.resolve(null) });
    const card = await bestCard();
    expect(card).toHaveTextContent('#271878');
    expect(screen.getByRole('note')).toHaveTextContent("Item names couldn't be loaded");
  });

  it('treats a failure to load item data like missing data', async () => {
    setup({ loadGameData: () => Promise.reject(new Error('boom')) });
    expect(await bestCard()).toHaveTextContent('#271878');
  });

  it('shows an error with a retry button', async () => {
    const loadReport = vi
      .fn<AppDeps['loadReport']>()
      .mockRejectedValueOnce(new Error('HTTP 500'))
      .mockResolvedValueOnce(reportFixture());
    const { user } = setup({ loadReport });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't read this report.");
    expect(alert).toHaveTextContent('HTTP 500');

    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await bestCard()).toBeInTheDocument();
    expect(loadReport).toHaveBeenCalledTimes(2);
  });

  it('shows non-Error failures as text', async () => {
    // Deliberately not an Error: third-party code can reject with anything.
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    setup({ loadReport: () => Promise.reject('plain failure') });
    expect(await screen.findByRole('alert')).toHaveTextContent('plain failure');
  });

  it('ignores results that arrive after unmounting', async () => {
    let resolve: (report: UpgradeReport) => void = () => undefined;
    let reject: (error: Error) => void = () => undefined;
    const { unmount } = setup({
      loadReport: () =>
        new Promise<UpgradeReport>((res, rej) => {
          resolve = res;
          reject = rej;
        }),
    });
    unmount();
    resolve(reportFixture());
    reject(new Error('late'));
    await Promise.resolve();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps working when preferences cannot be read or saved', async () => {
    const prefs = memoryStore();
    prefs.get = () => Promise.reject(new Error('read'));
    prefs.set = () => Promise.reject(new Error('write'));
    const { user } = setup({ prefs });
    await bestCard();
    await user.click(screen.getByRole('tab', { name: 'By slot' }));
    expect(screen.getByRole('tab', { name: 'By slot' })).toHaveAttribute('aria-selected', 'true');
  });

  it('speaks Portuguese and shows Portuguese item names', async () => {
    const data: GameData = gameDataFixture('br');
    setup({ language: 'pt-BR', loadGameData: () => Promise.resolve(data) });
    const card = await bestCard();
    expect(card).toHaveTextContent('Melhor upgrade');
    expect(card).toHaveTextContent('Chausses do Rancor Liberto');
    expect(card).toHaveTextContent('Pernas · ilvl 344 · Mítico');
    expect(card).toHaveTextContent('+2,04%');
    expect(within(card).getByRole('link')).toHaveAttribute(
      'href',
      'https://www.wowhead.com/pt/item=271878',
    );
    expect(screen.getByRole('tab', { name: 'Por fonte' })).toBeInTheDocument();
  });

  it('shows the drop type for upgraded variants and hides empty icons', async () => {
    const upgrade = makeUpgrade({ icon: '', dropType: 'max', name: 'Upgraded Thing' });
    const report: UpgradeReport = {
      ...reportFixture(),
      results: [
        {
          item: upgrade.itemId,
          level: 300,
          percDiff: 1,
          rawDiff: 1,
          dropLoc: 'Raid',
          dropType: 'max',
          dropDifficulty: 3,
        },
      ],
    };
    const { user, container } = setup({ loadReport: () => Promise.resolve(report) });
    // Only an upgraded variant exists, so nothing shows "as it drops".
    expect(await screen.findByText('No upgrades match your filters.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Upgraded' }));
    expect(await bestCard()).toHaveTextContent('Upgraded');
    expect(container.querySelector('span.ur-icon')).toBeInTheDocument();
  });

  describe('language switch', () => {
    const withPortugueseNames = () => Promise.resolve(gameDataFixture('br'));

    it('follows an English browser by default', async () => {
      setup({ loadGameData: withPortugueseNames });
      await bestCard();
      const group = screen.getByRole('group', { name: 'Language' });
      expect(within(group).getByRole('button', { name: /English/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('region', { name: 'Upgrade Radar' })).toHaveAttribute('lang', 'en');
    });

    it('follows a Portuguese browser by default', async () => {
      setup({ language: 'pt-BR', loadGameData: withPortugueseNames });
      await bestCard();
      const group = screen.getByRole('group', { name: 'Idioma' });
      expect(within(group).getByRole('button', { name: /Português/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('switches texts, item names, numbers and links, and remembers the choice', async () => {
      const prefs = memoryStore();
      const { user } = setup({ prefs, loadGameData: withPortugueseNames });
      expect(await bestCard()).toHaveTextContent('Chausses of Unbound Rancor');

      await user.click(screen.getByRole('button', { name: /Português/ }));

      const card = await bestCard();
      expect(card).toHaveTextContent('Melhor upgrade');
      expect(card).toHaveTextContent('Chausses do Rancor Liberto');
      expect(card).toHaveTextContent('Pernas · ilvl 344 · Mítico');
      expect(card).toHaveTextContent('+2,04%');
      expect(within(card).getByRole('link')).toHaveAttribute(
        'href',
        'https://www.wowhead.com/pt/item=271878',
      );
      expect(screen.getByRole('tab', { name: 'Por fonte' })).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Upgrade Radar' })).toHaveAttribute(
        'lang',
        'pt-BR',
      );
      expect(prefs.data.get(PREFS_KEY)).toMatchObject({ language: 'pt-BR' });

      await user.click(screen.getByRole('button', { name: /English/ }));
      expect(await bestCard()).toHaveTextContent('Best upgrade');
      expect(await bestCard()).toHaveTextContent('Chausses of Unbound Rancor');
      expect(prefs.data.get(PREFS_KEY)).toMatchObject({ language: 'en' });
    });

    it('keeps a saved choice over the browser language', async () => {
      setup({
        language: 'pt-BR',
        prefs: memoryStore({ [PREFS_KEY]: { language: 'en' } }),
        loadGameData: withPortugueseNames,
      });
      await waitFor(async () => {
        expect(await bestCard()).toHaveTextContent('Best upgrade');
      });
      expect(screen.getByRole('button', { name: /English/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('labels the minimized pill in the chosen language', async () => {
      setup({ prefs: memoryStore({ [PREFS_KEY]: { language: 'pt-BR', minimized: true } }) });
      expect(await screen.findByRole('button', { name: 'Mostrar Upgrade Radar' })).toHaveAttribute(
        'lang',
        'pt-BR',
      );
    });
  });
});
