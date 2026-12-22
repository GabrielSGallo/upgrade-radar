import { isRetailSpec } from '../core/qe-character';
import { sameFullWeights, toFullWeights, type FullWeights } from '../core/weights';
import { isCustomised, type WeightsState } from '../core/weights-state';
import type { KeyValueStore } from './qe-client';

export const WEIGHTS_KEY = 'savedWeights';

type Saved = Record<string, FullWeights>;

/** Weights belong to a spec, content and playstyle, as in QE Live. */
export function weightsKey({ spec, content, playstyle }: WeightsState): string {
  return [spec, content, playstyle].join('|');
}

/**
 * Remembers the weights the user saved, because QE Live forgets them when
 * the page reloads. Kept in the extension's storage, on this computer.
 */
export interface WeightMemory {
  /** Reads what is stored, including changes made in other tabs. */
  load(): Promise<void>;
  /** Saved weights that QE Live isn't using now, if any. */
  notInUse(state: WeightsState): FullWeights | null;
  /** Takes note of the weights in use: the user's, or back to defaults. */
  update(state: WeightsState): void;
  /** Notes only weights the user changed; defaults don't erase anything. */
  noteCustom(state: WeightsState): void;
  forget(state: WeightsState): void;
}

function parse(raw: unknown): Saved {
  const saved: Saved = {};
  if (typeof raw !== 'object' || raw === null) return saved;
  for (const [key, value] of Object.entries(raw)) {
    const weights = toFullWeights(value);
    if (weights) saved[key] = weights;
  }
  return saved;
}

export function createWeightMemory(store: KeyValueStore): WeightMemory {
  let saved = new Map<string, FullWeights>();
  // One at a time, so that quick changes don't overwrite each other.
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (task: () => Promise<void>) => {
    queue = queue.then(task).catch(() => undefined);
    return queue;
  };

  function put(key: string, weights: FullWeights | null) {
    if (weights) saved.set(key, weights);
    else saved.delete(key);
    void enqueue(async () => {
      // Start from storage: another tab may have saved other weights.
      const latest = new Map(Object.entries(parse(await store.get(WEIGHTS_KEY))));
      if (weights) latest.set(key, weights);
      else latest.delete(key);
      await store.set(WEIGHTS_KEY, Object.fromEntries(latest));
    });
  }

  function noteCustom(state: WeightsState) {
    if (!isRetailSpec(state.spec) || !isCustomised(state)) return;
    const key = weightsKey(state);
    const known = saved.get(key);
    if (!known || !sameFullWeights(known, state.weights)) put(key, state.weights);
  }

  return {
    load: () =>
      enqueue(async () => {
        saved = new Map(Object.entries(parse(await store.get(WEIGHTS_KEY))));
      }),
    notInUse(state) {
      const weights = saved.get(weightsKey(state));
      return weights && isCustomised(state) === false && !sameFullWeights(weights, state.weights)
        ? weights
        : null;
    },
    update(state) {
      if (isCustomised(state) === false) put(weightsKey(state), null);
      else noteCustom(state);
    },
    noteCustom,
    forget(state) {
      put(weightsKey(state), null);
    },
  };
}
