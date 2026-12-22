import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { savedWeightsDropped } from '../../src/core/qe-character';
import { parseWeightsState, toWeights, type WeightsState } from '../../src/core/weights-state';
import { answerWeightQuestions, askWeights } from '../../src/page/bridge';
import { readWeightsState } from '../../src/page/read-weights';
import { attachQeApp, FakeCharacter } from '../fake-qe';

const RAID = { crit: 0.595, haste: 0.587, mastery: 0.72, versatility: 0.54 };
const DUNGEON = { crit: 0.57, haste: 0.58, mastery: 0.65, versatility: 0.54 };
const CUSTOM = { crit: 0.587, haste: 0.72, mastery: 0.595, versatility: 0.54 };

const state = (overrides: Partial<WeightsState> = {}): WeightsState => ({
  spec: 'Holy Paladin',
  character: 'Testadin',
  content: 'Raid',
  weights: RAID,
  defaults: RAID,
  simulated: false,
  marksDefaults: true,
  otherCustomised: false,
  ...overrides,
});

describe('readWeightsState', () => {
  let element: HTMLElement;
  beforeEach(() => {
    element = document.createElement('input');
  });

  it.each(['player', 'char'] as const)('finds the character passed as "%s"', (prop) => {
    attachQeApp(element, prop);
    expect(readWeightsState(element)).toEqual(state());
  });

  it('follows the content selected in the app', () => {
    const app = attachQeApp(element);
    app.state.contentType = 'Dungeon';
    expect(readWeightsState(element)).toMatchObject({ content: 'Dungeon', weights: DUNGEON });
  });

  it('tells edited weights from the defaults, for each content', () => {
    const app = attachQeApp(element);
    app.character.models.Raid.baseStatWeights = { ...CUSTOM, intellect: 1 };
    expect(readWeightsState(element)).toMatchObject({
      weights: CUSTOM,
      defaults: RAID,
      otherCustomised: false,
    });
    app.state.contentType = 'Dungeon';
    expect(readWeightsState(element)).toMatchObject({
      weights: DUNGEON,
      defaults: DUNGEON,
      otherCustomised: true,
    });
  });

  it('finds the defaults of Discipline, whose playstyle renames itself', () => {
    attachQeApp(element, 'player', new FakeCharacter('Discipline Priest'));
    expect(readWeightsState(element)).toMatchObject({ defaults: RAID, marksDefaults: false });
  });

  it('knows when QE Live simulates the spec', () => {
    const app = attachQeApp(element);
    app.character.models.Raid.modelType.Raid = 'CastModel';
    expect(readWeightsState(element)?.simulated).toBe(true);
  });

  it('has no defaults to offer when a new model has none', () => {
    const app = attachQeApp(element);
    class Bare {
      baseStatWeights = {};
      modelName = 'x';
      contentType = 'Raid';
    }
    const bare = Object.assign(new Bare(), { baseStatWeights: CUSTOM });
    app.character.getActiveModel = () => bare as never;
    expect(readWeightsState(element)).toMatchObject({
      weights: CUSTOM,
      defaults: null,
      marksDefaults: false,
      otherCustomised: false,
    });
  });

  it('gives null when the page is not what it expects', () => {
    expect(readWeightsState(element)).toBeNull();

    const app = attachQeApp(element);
    app.state.contentType = 'Arena';
    expect(readWeightsState(element)).toBeNull();

    app.state.contentType = 'Raid';
    app.character.models.Raid.baseStatWeights = {};
    expect(readWeightsState(element)).toBeNull();

    app.character.getActiveModel = () => {
      throw new Error('changed upstream');
    };
    expect(readWeightsState(element)).toBeNull();
  });
});

describe('askWeights', () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  it('gets the answer from the page script', () => {
    stop = answerWeightQuestions();
    const element = document.createElement('input');
    document.body.append(element);
    attachQeApp(element);
    expect(askWeights(element)).toEqual(state());
    element.remove();
  });

  it('is null when nothing answers or the element is unknown', () => {
    expect(askWeights(document.body)).toBeNull();
    stop = answerWeightQuestions();
    expect(askWeights(document.body)).toBeNull();
  });
});

describe('parseWeightsState', () => {
  it('accepts a full answer', () => {
    expect(parseWeightsState(JSON.stringify(state()))).toEqual(state());
  });

  it('fills in what is missing with the cautious value', () => {
    expect(
      parseWeightsState(JSON.stringify({ spec: 'X', content: 'Dungeon', weights: DUNGEON })),
    ).toEqual({
      spec: 'X',
      character: '',
      content: 'Dungeon',
      weights: DUNGEON,
      defaults: null,
      simulated: false,
      marksDefaults: false,
      otherCustomised: false,
    });
  });

  it.each([
    ['a non-string', { weights: RAID }],
    ['broken JSON', '{'],
    ['null', 'null'],
    ['no spec', JSON.stringify({ ...state(), spec: 1 })],
    ['an unknown content', JSON.stringify({ ...state(), content: 'Arena' })],
    ['a missing weight', JSON.stringify({ ...state(), weights: { crit: 1 } })],
  ])('rejects %s', (_label, answer) => {
    expect(parseWeightsState(answer)).toBeNull();
  });

  it('rejects weights that are not finite numbers', () => {
    expect(toWeights({ ...RAID, haste: '0.5' })).toBeNull();
    expect(toWeights({ ...RAID, haste: Number.NaN })).toBeNull();
    expect(toWeights([])).toBeNull();
  });
});

describe('savedWeightsDropped', () => {
  const saved = (weights: unknown, charName = 'Testadin') =>
    JSON.stringify(
      JSON.stringify([
        {
          spec: 'Holy Paladin',
          charName,
          activeModelID: { Raid: 0 },
          castModels: [{ baseStatWeights: weights }],
        },
      ]),
    );

  it('notices edited weights that were saved but are not in use', () => {
    expect(savedWeightsDropped(saved(CUSTOM), state())).toBe(true);
  });

  it.each([
    ['nothing is saved', null, state()],
    [
      'the saved weights are defaults, even older ones',
      saved({ ...CUSTOM, defaults: true }),
      state(),
    ],
    ['the saved weights equal the defaults', saved(RAID), state()],
    ['the saved weights are unreadable', saved('x'), state()],
    ['the saved weights are incomplete', saved({ crit: 1 }), state()],
    ['they belong to another character', saved(CUSTOM, 'Other'), state()],
    ['edited weights are in use', saved(CUSTOM), state({ weights: CUSTOM })],
    ['the defaults are unknown', saved(CUSTOM), state({ defaults: null })],
    ['QE Live does not mark defaults for the spec', saved(CUSTOM), state({ marksDefaults: false })],
  ])('says no when %s', (_label, raw, current) => {
    expect(savedWeightsDropped(raw, current)).toBe(false);
  });
});
