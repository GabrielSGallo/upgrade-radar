import { screen, waitFor, within } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  findContentSelector,
  IN_USE_ROOT_ID,
  startWeightsInUseMounter,
} from '../../src/content/weights-in-use-mounter';
import type { WeightsMounter, WeightsMounterDeps } from '../../src/content/weights-mounter';
import { answerWeightQuestions, weightsPage } from '../../src/page/bridge';
import { createWeightMemory, WEIGHTS_KEY } from '../../src/services/weight-memory';
import { PREFS_KEY } from '../../src/ui/preferences';
import { attachQeApp, FakeCharacter, type FakeApp } from '../fake-qe';
import { memoryStore } from '../helpers';

const CUSTOM = { crit: 0.587, haste: 0.72, mastery: 0.595, versatility: 0.54, leech: 0.22 };
const RAID_KEY = 'Holy Paladin|Raid|Any';

describe('weights in use, next to the Content selector', () => {
  let mounter: WeightsMounter | undefined;
  let stopAnswering: () => void;
  let app: FakeApp;
  let path: string;

  const select = () => document.getElementById('content') as HTMLInputElement;
  const host = () => document.getElementById(IN_USE_ROOT_ID);

  function openTool(character?: FakeCharacter) {
    const page = document.createElement('div');
    page.innerHTML = `<div id="panel"><div id="row">
        <div><span id="label">Raid</span><input aria-hidden="true" id="content" value="Raid"></div>
        <div><input aria-hidden="true" value="Herald of the Sun"></div>
      </div><div id="settings">Optional Settings</div></div>`;
    document.body.append(page);
    app = attachQeApp(select(), 'player', character);
    return page;
  }

  /** As in QE Live, only the selector's text changes in the page. */
  function chooseContent(content: 'Raid' | 'Dungeon') {
    app.state.contentType = content;
    select().value = content;
    const text = document.getElementById('label')?.firstChild;
    if (text) text.nodeValue = content;
  }

  const start = (deps: Partial<WeightsMounterDeps> = {}) => {
    mounter = startWeightsInUseMounter({
      prefs: memoryStore(),
      language: 'en-US',
      page: weightsPage,
      memory: createWeightMemory(memoryStore()),
      pathname: () => path,
      delay: 0,
      ...deps,
    });
  };

  beforeEach(() => {
    document.body.innerHTML = '';
    path = '/live/upgradefinder';
    stopAnswering = answerWeightQuestions();
  });
  afterEach(() => {
    mounter?.stop();
    stopAnswering();
  });

  it('shows the defaults right below the selector', async () => {
    openTool();
    start();
    const strip = await screen.findByRole('region', { name: 'Weights in use for Raid' });
    expect(strip).toHaveTextContent('QE Live defaults');
    expect(strip).toHaveTextContent('Crit 0.595Haste 0.587Mastery 0.72Versatility 0.54Leech 0.22');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(document.getElementById('row')?.nextElementSibling).toBe(host());
  });

  it('follows the content, and says when the edited weights are for the other one', async () => {
    openTool();
    app.character.models.Raid.baseStatWeights = CUSTOM;
    start();
    expect(
      await screen.findByRole('region', { name: 'Weights in use for Raid' }),
    ).toHaveTextContent('Your weights');

    chooseContent('Dungeon');
    const strip = await screen.findByRole('region', { name: 'Weights in use for Dungeon' });
    expect(strip).toHaveTextContent('QE Live defaults');
    expect(strip).toHaveTextContent('Mastery 0.65');
    expect(screen.getByRole('note')).toHaveTextContent(
      'You changed the weights for Raid only. With Content on Dungeon, QE Live uses its defaults.',
    );
    expect(document.querySelectorAll(`#${IN_USE_ROOT_ID}`)).toHaveLength(1);
  });

  it('offers weights lost in a reload and puts them back with one click', async () => {
    openTool();
    const store = memoryStore({ [WEIGHTS_KEY]: { [RAID_KEY]: CUSTOM } });
    start({ memory: createWeightMemory(store) });
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent('QE Live went back to its defaults when the page loaded.');
    expect(note).toHaveTextContent('Haste 0.72');

    await userEvent.click(within(note).getByRole('button', { name: 'Use my weights' }));
    expect(app.character.models.Raid.baseStatWeights).toEqual({ intellect: 1, ...CUSTOM });
    const strip = screen.getByRole('region', { name: 'Weights in use for Raid' });
    expect(strip).toHaveTextContent('Your weights');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('lets the user keep the defaults, and does not ask again', async () => {
    openTool();
    const store = memoryStore({ [WEIGHTS_KEY]: { [RAID_KEY]: CUSTOM } });
    start({ memory: createWeightMemory(store) });
    await userEvent.click(await screen.findByRole('button', { name: 'Keep the defaults' }));
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(store.data.get(WEIGHTS_KEY)).toEqual({});
    });
  });

  it('remembers edited weights it finds in use', async () => {
    openTool();
    app.character.models.Raid.baseStatWeights = CUSTOM;
    const store = memoryStore();
    start({ memory: createWeightMemory(store) });
    await screen.findByRole('region', { name: 'Weights in use for Raid' });
    await waitFor(() => {
      expect(store.data.get(WEIGHTS_KEY)).toEqual({ [RAID_KEY]: CUSTOM });
    });
  });

  it('says when the spec is simulated', async () => {
    openTool();
    app.character.models.Raid.modelType.Raid = 'CastModel';
    start();
    expect(await screen.findByRole('note')).toHaveTextContent(
      'QE Live simulates this spec in Raid',
    );
  });

  it('shows the values without judging them when the defaults are unknown', async () => {
    openTool();
    start({
      page: {
        ...weightsPage,
        ask: (element) => {
          const state = weightsPage.ask(element);
          return state && { ...state, defaults: null };
        },
      },
    });
    const strip = await screen.findByRole('region', { name: 'Weights in use for Raid' });
    expect(strip).toHaveTextContent('Crit 0.595');
    expect(strip).not.toHaveTextContent('QE Live defaults');
    expect(strip).not.toHaveTextContent('Your weights');
  });

  it('uses the language picked in the panel', async () => {
    openTool();
    start({ prefs: memoryStore({ [PREFS_KEY]: { language: 'pt-BR' } }) });
    const strip = await screen.findByRole('region', { name: 'Pesos em uso para Raid' });
    expect(strip).toHaveTextContent('Padrão do QE Live');
    expect(strip).toHaveTextContent('Crit 0,595');
  });

  it('comes and goes with the tool pages', async () => {
    const prefs = memoryStore();
    prefs.get = () => Promise.reject(new Error('read'));
    start({ prefs });
    path = '/live/topgear';
    const page = openTool();
    await screen.findByRole('region', { name: 'Weights in use for Raid' });

    page.remove();
    await waitFor(() => {
      expect(host()).toBeNull();
    });

    path = '/live/trinkets';
    openTool();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(host()).toBeNull();
  });

  it.each([
    ['QE Live cannot be read', { page: { ask: () => null, use: () => null } }, undefined],
    ['the character is not retail', {}, new FakeCharacter('Holy Paladin Classic')],
  ])('shows nothing when %s', async (_label, deps, character) => {
    openTool(character);
    start(deps);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(host()).toBeNull();
  });

  it('stays away once stopped, even if preferences load later', async () => {
    openTool();
    let finish: (value: unknown) => void = () => undefined;
    const prefs = memoryStore();
    prefs.get = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    start({ prefs });
    mounter?.stop();
    finish(null);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(host()).toBeNull();
  });
});

describe('findContentSelector', () => {
  it('needs the row that Content shares with Playstyle', () => {
    document.body.innerHTML = '<div><input aria-hidden="true" value="Raid"></div>';
    expect(findContentSelector(document)).toBeNull();
    document.body.innerHTML = '<input aria-hidden="true" value="US">';
    expect(findContentSelector(document)).toBeNull();
  });
});
