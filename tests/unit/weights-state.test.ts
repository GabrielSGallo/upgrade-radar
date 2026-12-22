import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toFullWeights } from '../../src/core/weights';
import { isCustomised, parseWeightsState, type WeightsState } from '../../src/core/weights-state';
import { answerWeightQuestions, weightsPage } from '../../src/page/bridge';
import { readWeightsState, useWeights } from '../../src/page/read-weights';
import { attachQeApp, FakeCharacter } from '../fake-qe';

const RAID = { crit: 0.595, haste: 0.587, mastery: 0.72, versatility: 0.54, leech: 0.22 };
const DUNGEON = { crit: 0.57, haste: 0.58, mastery: 0.65, versatility: 0.54, leech: 0.2 };
const CUSTOM = { crit: 0.587, haste: 0.72, mastery: 0.595, versatility: 0.54, leech: 0.22 };

const state = (overrides: Partial<WeightsState> = {}): WeightsState => ({
  spec: 'Holy Paladin',
  content: 'Raid',
  playstyle: 'Any',
  weights: RAID,
  defaults: RAID,
  simulated: false,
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
    expect(readWeightsState(element)).toMatchObject({ defaults: RAID });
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

describe('useWeights', () => {
  it('sets the weights of the selected content only', () => {
    const element = document.createElement('input');
    const app = attachQeApp(element);
    app.state.contentType = 'Dungeon';
    useWeights(element, CUSTOM);
    // Like QE Live's own Save: intellect stays 1 and the default mark goes.
    expect(app.character.models.Dungeon.baseStatWeights).toEqual({ intellect: 1, ...CUSTOM });
    app.state.contentType = 'Raid';
    expect(readWeightsState(element)?.weights).toEqual(RAID);
  });

  it('does nothing on a page it does not know', () => {
    expect(() => {
      useWeights(document.createElement('input'), CUSTOM);
    }).not.toThrow();
    const element = document.createElement('input');
    const app = attachQeApp(element);
    app.character.getActiveModel = () => {
      throw new Error('changed upstream');
    };
    expect(() => {
      useWeights(element, CUSTOM);
    }).not.toThrow();
  });
});

describe('isCustomised', () => {
  it('compares with the defaults, when they are known', () => {
    expect(isCustomised(state())).toBe(false);
    expect(isCustomised(state({ weights: { ...RAID, leech: 0.3 } }))).toBe(true);
    expect(isCustomised(state({ defaults: null }))).toBeNull();
  });
});

describe('weightsPage', () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  it('gets the answer from the page script', () => {
    stop = answerWeightQuestions();
    const element = document.createElement('input');
    document.body.append(element);
    attachQeApp(element);
    expect(weightsPage.ask(element)).toEqual(state());
    element.remove();
  });

  it('puts weights in use and returns the new state', () => {
    stop = answerWeightQuestions();
    const element = document.createElement('input');
    document.body.append(element);
    attachQeApp(element);
    expect(weightsPage.use(element, CUSTOM)).toEqual(state({ weights: CUSTOM }));
    // Other scripts on the page could send anything; it must be ignored.
    for (const detail of ['{', '{"crit":1}', 5]) {
      element.dispatchEvent(
        new CustomEvent('upgrade-radar:use-weights', { bubbles: true, detail }),
      );
    }
    expect(weightsPage.ask(element)?.weights).toEqual(CUSTOM);
    element.remove();
  });

  it('is null when nothing answers or the element is unknown', () => {
    expect(weightsPage.ask(document.body)).toBeNull();
    stop = answerWeightQuestions();
    expect(weightsPage.ask(document.body)).toBeNull();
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
      content: 'Dungeon',
      playstyle: '',
      weights: DUNGEON,
      defaults: null,
      simulated: false,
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

  it('rejects weights QE Live would not accept', () => {
    expect(toFullWeights({ ...RAID, haste: '0.5' })).toBeNull();
    expect(toFullWeights({ ...RAID, haste: Number.NaN })).toBeNull();
    expect(toFullWeights([])).toBeNull();
    expect(toFullWeights(null)).toBeNull();
    // QE Live's own limits.
    expect(toFullWeights({ ...RAID, haste: 2.1 })).toBeNull();
    expect(toFullWeights({ ...RAID, haste: -0.1 })).toBeNull();
  });
});
