import { screen, waitFor, within } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  startWeightsMounter,
  WEIGHTS_ROOT_ID,
  type WeightsMounter,
  type WeightsMounterDeps,
} from '../../src/content/weights-mounter';
import { PREFS_KEY } from '../../src/ui/preferences';
import { answerWeightQuestions, weightsPage } from '../../src/page/bridge';
import { createWeightMemory, WEIGHTS_KEY } from '../../src/services/weight-memory';
import { attachQeApp } from '../fake-qe';
import { memoryStore, weightsDialogFixture } from '../helpers';

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const values = () =>
  ['CriticalInput', 'HasteInput', 'MasteryInput', 'VersatilityInput'].map((id) => field(id).value);

/**
 * React hides changes made through `element.value`: it shadows the property
 * on each element and ignores input events whose value it already knows.
 */
function trackLikeReact(input: HTMLInputElement) {
  const seen: string[] = [];
  let known = input.value;
  Object.defineProperty(input, 'value', {
    configurable: true,
    get: () => Reflect.get<HTMLInputElement, 'value'>(HTMLInputElement.prototype, 'value', input),
    set: (value: string) => {
      known = value;
      Reflect.set(HTMLInputElement.prototype, 'value', value, input);
    },
  });
  input.addEventListener('input', () => {
    if (input.value === known) return;
    known = input.value;
    seen.push(input.value);
  });
  return seen;
}

function openDialog(change: (html: string) => string = (html) => html) {
  const page = document.createElement('div');
  page.innerHTML = change(weightsDialogFixture());
  document.body.append(page);
  return page;
}

function saved(entries: Record<string, unknown> = {}): Pick<Storage, 'getItem'> {
  return { getItem: (key) => (key in entries ? JSON.stringify(entries[key]) : null) };
}

describe('weight helper in the QE Live dialog', () => {
  let mounter: WeightsMounter | undefined;

  const start = (deps: Partial<WeightsMounterDeps> = {}) => {
    mounter = startWeightsMounter({
      prefs: memoryStore(),
      language: 'en-US',
      saved: saved(),
      page: { ask: () => null, use: () => null },
      memory: createWeightMemory(memoryStore()),
      ...deps,
    });
    return userEvent.setup();
  };
  const helper = () => screen.findByRole('region', { name: 'Weights from a stat priority' });
  const pick = async (user: ReturnType<typeof userEvent.setup>, ...names: string[]) => {
    const group = within(await helper()).getByRole('group', { name: 'Stat priority' });
    for (const name of names) {
      await user.click(within(group).getByRole('button', { name: new RegExp(name) }));
    }
  };

  beforeEach(() => {
    document.body.innerHTML = '';
  });
  afterEach(() => {
    mounter?.stop();
  });

  it('fills the fields in the order the user picks, in a way React notices', async () => {
    openDialog();
    const seen = trackLikeReact(field('HasteInput'));
    const user = start();
    await pick(user, 'Mastery', 'Haste', 'Crit');
    expect(screen.queryByRole('button', { name: 'Fill in the fields' })).not.toBeInTheDocument();
    await pick(user, 'Versatility');

    const preview = within(await helper()).getByRole('list', { name: 'Weights before and after' });
    expect(
      within(preview)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Mastery 0.72 → 0.72',
      'Haste 0.587 → 0.595',
      'Crit 0.595 → 0.587',
      'Versatility 0.54 → 0.54',
    ]);
    // Nothing is touched before the user asks for it.
    expect(values()).toEqual(['0.595', '0.587', '0.72', '0.54']);

    await user.click(screen.getByRole('button', { name: 'Fill in the fields' }));
    expect(values()).toEqual(['0.587', '0.595', '0.72', '0.54']);
    expect(seen).toEqual(['0.595']);
    expect(field('LeechInput').value).toBe('0.22');
    expect(within(await helper()).getByRole('status')).toHaveTextContent(
      'Filled in. Check the values and press Save (Raid only).',
    );
  });

  it('offers to fill again after the fields are reset', async () => {
    openDialog();
    const user = start();
    await pick(user, 'Mastery', 'Haste', 'Crit', 'Versatility');
    await user.click(screen.getByRole('button', { name: 'Fill in the fields' }));

    // QE Live's reset sets the values itself, without an input event.
    document.getElementById('reset')?.addEventListener('click', () => {
      field('CriticalInput').value = '0.595';
      field('HasteInput').value = '0.587';
    });
    await user.click(screen.getByRole('button', { name: 'Reset to Defaults' }));
    expect(await screen.findByRole('button', { name: 'Fill in the fields' })).toBeInTheDocument();
  });

  it('says so when the weights already follow the order', async () => {
    openDialog();
    const user = start();
    await pick(user, 'Mastery', 'Crit', 'Haste', 'Versatility');
    expect(within(await helper()).getByRole('status')).toHaveTextContent(
      'Your weights already follow this order.',
    );
    expect(screen.queryByRole('button', { name: 'Fill in the fields' })).not.toBeInTheDocument();
  });

  it('numbers the picks and lets the user clear them', async () => {
    openDialog();
    const user = start();
    await pick(user, 'Haste', 'Crit');
    expect(screen.getByRole('button', { name: '2. Crit' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '1. Haste' }));
    expect(screen.getByRole('button', { name: '1. Crit' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('button', { name: 'Crit' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('waits for every weight field to be filled in', async () => {
    openDialog();
    const user = start();
    await pick(user, 'Mastery', 'Haste', 'Crit', 'Versatility');
    await user.clear(field('HasteInput'));
    expect(await screen.findByText('Fill in all four weights above first.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fill in the fields' })).not.toBeInTheDocument();
    await user.type(field('HasteInput'), '0.9');
    await waitFor(() => {
      expect(screen.getByRole('list')).toHaveTextContent('Haste 0.9 → 0.72');
    });
  });

  it('links to the page for the character spec, not its name, and the current content', async () => {
    openDialog();
    start({ saved: saved({ contentType: 'Dungeon' }) });
    const link = within(await helper()).getByRole('link', {
      name: /See the Dungeon priority on Archon/,
    });
    expect(link).toHaveAttribute('href', expect.stringContaining('/holy/paladin/mythic-plus/'));
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('trusts the open page over saved settings, which another tab may have changed', async () => {
    // Regression: with two tabs, the helper named the other tab's content.
    openDialog();
    const app = attachQeApp(field('CriticalInput'), 'char');
    app.state.contentType = 'Dungeon';
    app.character.models.Dungeon.modelType.Dungeon = 'CastModel';
    const stopAnswering = answerWeightQuestions();
    start({ saved: saved({ contentType: 'Raid' }), page: weightsPage });
    const region = await helper();
    expect(region).toHaveTextContent('Upgrade Radar · Dungeon');
    expect(region).toHaveTextContent('only while Content is set to Dungeon');
    expect(within(region).getByRole('note')).toHaveTextContent('simulates this spec in Dungeon');
    stopAnswering();
  });

  it('remembers what the user saves, and forgets it on a reset', async () => {
    openDialog();
    const app = attachQeApp(field('CriticalInput'), 'char');
    const model = app.character.models.Raid;
    const defaults = model.baseStatWeights;
    const mine = { crit: 0.6, haste: 0.7, mastery: 0.5, versatility: 0.4, leech: 0.3 };
    const reset = document.getElementById('reset');
    const save = document.createElement('button');
    save.textContent = 'Save';
    reset?.after(save);
    save.addEventListener('click', () => {
      model.baseStatWeights = { intellect: 1, ...mine };
    });
    reset?.addEventListener('click', () => {
      model.baseStatWeights = defaults;
    });
    const stopAnswering = answerWeightQuestions();
    const store = memoryStore();
    const user = start({ page: weightsPage, memory: createWeightMemory(store) });

    // Filling in or editing the fields is not saving.
    await pick(user, 'Mastery', 'Haste', 'Crit', 'Versatility');
    await user.click(screen.getByRole('button', { name: 'Fill in the fields' }));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(store.data.has(WEIGHTS_KEY)).toBe(false);

    await user.click(save);
    await waitFor(() => {
      expect(store.data.get(WEIGHTS_KEY)).toEqual({ 'Holy Paladin|Raid|Any': mine });
    });
    await user.click(screen.getByRole('button', { name: 'Reset to Defaults' }));
    await waitFor(() => {
      expect(store.data.get(WEIGHTS_KEY)).toEqual({});
    });
    stopAnswering();
  });

  it('warns when QE Live simulates the spec', async () => {
    openDialog();
    const paladin = {
      spec: 'Holy Paladin',
      activeModelID: { Raid: 0 },
      castModels: [{ modelType: { Raid: 'CastModel' } }],
    };
    start({ saved: saved({ allChar: JSON.stringify([paladin]) }) });
    expect(within(await helper()).getByRole('note')).toHaveTextContent(
      'QE Live simulates this spec in Raid',
    );
  });

  it('uses the language picked in the panel', async () => {
    openDialog();
    const user = start({ prefs: memoryStore({ [PREFS_KEY]: { language: 'pt-BR' } }) });
    const region = await screen.findByRole('region', { name: 'Pesos pela prioridade de status' });
    expect(region).toHaveAttribute('lang', 'pt-BR');
    for (const name of ['Haste', 'Mastery', 'Crit', 'Versatility']) {
      await user.click(within(region).getByRole('button', { name }));
    }
    expect(within(region).getByRole('list')).toHaveTextContent('Haste 0,587 → 0,72');
  });

  it('still appears when preferences cannot be read', async () => {
    openDialog();
    const prefs = memoryStore();
    prefs.get = () => Promise.reject(new Error('read'));
    start({ prefs });
    expect(await helper()).toBeInTheDocument();
  });

  it('follows the dialog as it opens, closes and opens again', async () => {
    start();
    expect(document.getElementById(WEIGHTS_ROOT_ID)).toBeNull();
    const page = openDialog();
    expect(await helper()).toBeInTheDocument();
    expect(screen.getByTestId('weights-grid')).toContainElement(
      document.getElementById(WEIGHTS_ROOT_ID),
    );
    page.remove();
    openDialog();
    expect(await helper()).toBeInTheDocument();
    expect(document.querySelectorAll(`#${WEIGHTS_ROOT_ID}`)).toHaveLength(1);

    mounter?.stop();
    expect(document.getElementById(WEIGHTS_ROOT_ID)).toBeNull();
  });

  it('does not render into a dialog that closed while loading', async () => {
    const page = openDialog();
    let finish: (value: unknown) => void = () => undefined;
    const prefs = memoryStore();
    prefs.get = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    start({ prefs });
    mounter?.stop();
    finish(null);
    await Promise.resolve();
    expect(page.querySelector('section')).toBeNull();
  });

  it.each([
    [
      'a Classic character',
      (html: string) => html.replace('"Holy Paladin"', '"Holy Paladin Classic"'),
    ],
    ['a form missing a stat', (html: string) => html.replace('VersatilityInput', 'SpiritInput')],
    ['a page without the dialog', (html: string) => html.replace('role="dialog"', '')],
  ])('stays out of %s', async (_label, change) => {
    openDialog(change);
    start();
    await Promise.resolve();
    expect(document.getElementById(WEIGHTS_ROOT_ID)).toBeNull();
  });
});
