import type { WeightContent } from '../src/core/qe-character';

const DEFAULTS: Record<string, Record<string, unknown>> = {
  Raid: { intellect: 1, haste: 0.587, crit: 0.595, mastery: 0.72, versatility: 0.54, leech: 0.22 },
  Dungeon: { intellect: 1, haste: 0.58, crit: 0.57, mastery: 0.65, versatility: 0.54, leech: 0.2 },
};

/** Behaves like QE Live's cast model: a new one starts with the defaults. */
export class FakeModel {
  baseStatWeights: unknown;
  modelType: Record<string, string> = { Raid: 'Default', Dungeon: 'Default' };
  modelName: string;

  constructor(
    spec: string,
    readonly contentType: string,
    playstyle: string,
    readonly arrayID: unknown,
  ) {
    // Discipline is created as "Oracle", which then calls itself "Default".
    const known = spec !== 'Discipline Priest' || playstyle === 'Oracle';
    this.modelName = spec === 'Discipline Priest' ? 'Default' : playstyle;
    const marked = spec === 'Holy Paladin' ? { defaults: true } : {};
    this.baseStatWeights = known ? { ...DEFAULTS[contentType], ...marked } : {};
  }
}

export class FakeCharacter {
  readonly charName = 'Testadin';
  readonly models: Record<WeightContent, FakeModel>;

  constructor(readonly spec = 'Holy Paladin') {
    const playstyle = spec === 'Discipline Priest' ? 'Oracle' : 'Any';
    this.models = {
      Raid: new FakeModel(spec, 'Raid', playstyle, 0),
      Dungeon: new FakeModel(spec, 'Dungeon', playstyle, 1),
    };
  }

  getActiveModel(content: WeightContent) {
    return this.models[content];
  }
}

export interface FakeApp {
  character: FakeCharacter;
  state: { contentType: unknown };
}

/** Attaches React-like internals, with the app's data a few levels up. */
export function attachQeApp(
  element: Element,
  prop: 'char' | 'player' = 'player',
  character = new FakeCharacter(),
): FakeApp {
  const state = { contentType: 'Raid' as unknown };
  const provider = { memoizedProps: { store: { getState: () => state } }, return: null };
  const tool = { memoizedProps: { [prop]: character }, return: provider };
  const text = { memoizedProps: null, return: tool };
  Object.assign(element, { __reactFiber$abc: { memoizedProps: { id: 'x' }, return: text } });
  return { character, state };
}
