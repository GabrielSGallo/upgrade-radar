import { describe, expect, it } from 'vitest';
import type { FullWeights } from '../../src/core/weights';
import type { WeightsState } from '../../src/core/weights-state';
import { createWeightMemory, WEIGHTS_KEY, weightsKey } from '../../src/services/weight-memory';
import { memoryStore } from '../helpers';

const DEFAULTS: FullWeights = {
  crit: 0.77,
  haste: 0.72,
  mastery: 0.55,
  versatility: 0.59,
  leech: 0.2,
};
const MINE: FullWeights = { ...DEFAULTS, crit: 0.55, mastery: 0.77 };

const state = (overrides: Partial<WeightsState> = {}): WeightsState => ({
  spec: 'Restoration Shaman',
  content: 'Raid',
  playstyle: 'Totemic',
  weights: DEFAULTS,
  defaults: DEFAULTS,
  simulated: false,
  otherCustomised: false,
  ...overrides,
});
const mine = state({ weights: MINE });

describe('createWeightMemory', () => {
  it('offers saved weights once QE Live is back on its defaults', async () => {
    const store = memoryStore();
    const before = createWeightMemory(store);
    before.update(mine);
    await before.load(); // Waits for the save.

    const later = createWeightMemory(store);
    expect(later.notInUse(state())).toBeNull();
    await later.load();
    expect(later.notInUse(state())).toEqual(MINE);
    expect(later.notInUse(mine)).toBeNull();
  });

  it('keeps each spec, content and playstyle apart', async () => {
    const memory = createWeightMemory(memoryStore());
    memory.update(mine);
    await memory.load();
    expect(memory.notInUse(state({ content: 'Dungeon' }))).toBeNull();
    expect(memory.notInUse(state({ playstyle: 'Farseer' }))).toBeNull();
    expect(memory.notInUse(state({ spec: 'Holy Priest' }))).toBeNull();
  });

  it('forgets when the user goes back to the defaults', async () => {
    const store = memoryStore({ [WEIGHTS_KEY]: { [weightsKey(mine)]: MINE } });
    // Before loading, on purpose: the dialog can open right away.
    const memory = createWeightMemory(store);
    memory.update(state());
    await memory.load();
    expect(memory.notInUse(state())).toBeNull();
    expect(store.data.get(WEIGHTS_KEY)).toEqual({});
  });

  it('does not take defaults seen in passing for a decision to forget', async () => {
    const store = memoryStore({ [WEIGHTS_KEY]: { [weightsKey(mine)]: MINE } });
    const memory = createWeightMemory(store);
    await memory.load();
    memory.noteCustom(state());
    memory.noteCustom(state({ defaults: null }));
    await memory.load();
    expect(memory.notInUse(state())).toEqual(MINE);
  });

  it('remembers leech, which is not part of a priority', async () => {
    const memory = createWeightMemory(memoryStore());
    memory.noteCustom(state({ weights: { ...DEFAULTS, leech: 0.4 } }));
    await memory.load();
    expect(memory.notInUse(state())?.leech).toBe(0.4);
  });

  it('keeps what another tab saved meanwhile', async () => {
    const store = memoryStore();
    const tabA = createWeightMemory(store);
    const tabB = createWeightMemory(store);
    await Promise.all([tabA.load(), tabB.load()]);
    tabA.update(mine);
    await tabA.load();
    // Tab B doesn't know about it yet, and must not erase it.
    tabB.update({ ...mine, content: 'Dungeon' });
    await tabB.load();
    await tabA.load();
    expect(tabA.notInUse(state())).toEqual(MINE);
    expect(tabA.notInUse(state({ content: 'Dungeon' }))).toEqual(MINE);
  });

  it('ignores other specs, damaged storage and storage errors', async () => {
    const store = memoryStore({
      [WEIGHTS_KEY]: { [weightsKey(mine)]: { ...MINE, crit: 'x' }, other: null },
    });
    const memory = createWeightMemory(store);
    memory.update(state({ spec: 'Holy Paladin Classic', weights: MINE }));
    await memory.load();
    expect(memory.notInUse(state())).toBeNull();

    store.get = () => Promise.reject(new Error('read'));
    memory.update(mine);
    await expect(memory.load()).resolves.toBeUndefined();
    // Still works for as long as this page is open.
    expect(memory.notInUse(state())).toEqual(MINE);
  });
});
