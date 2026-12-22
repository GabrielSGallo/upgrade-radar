/**
 * Runs in the page's own JavaScript world, next to QE Live's code.
 *
 * What QE Live saves in the browser is not always what it uses: on every
 * page load it goes back to its default weights and leaves the saved ones
 * behind, and another tab can save over them. So the weights and the
 * selected content are read from the running app: from an element on the
 * page, up React's component tree, to the character and the Redux store.
 *
 * None of this is a public interface. Anything unexpected gives null and
 * the extension shows nothing rather than something wrong.
 */
import type { WeightContent } from '../core/qe-character';
import { sameWeights, type StatWeights } from '../core/weights';
import { toWeights, type WeightsState } from '../core/weights-state';

interface Fiber {
  memoizedProps?: Record<string, unknown> | null;
  return?: Fiber | null;
}

/** QE Live's model of a character for one content and playstyle. */
interface CastModel {
  constructor: new (spec: string, content: string, playstyle: string, id: unknown) => CastModel;
  modelName: string;
  contentType: string;
  arrayID: unknown;
  baseStatWeights: unknown;
  modelType?: Partial<Record<WeightContent, string>>;
}

interface Character {
  spec: string;
  charName?: unknown;
  getActiveModel(content: WeightContent): CastModel;
}

interface Store {
  getState(): { contentType?: unknown };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isCharacter = (value: unknown): value is Character =>
  isObject(value) && typeof value.getActiveModel === 'function' && typeof value.spec === 'string';

const isStore = (value: unknown): value is Store =>
  isObject(value) && typeof value.getState === 'function';

function fiberOf(element: Element): Fiber | null {
  const key = Object.keys(element).find((k) => k.startsWith('__reactFiber$'));
  return key ? ((element as unknown as Record<string, Fiber>)[key] ?? null) : null;
}

/** Discipline's model is created as "Oracle" but then names itself "Default". */
const ALTERNATIVE_PLAYSTYLES = ['Oracle'];

/** A new model starts with QE Live's defaults, so make one and look. */
function defaultWeights(
  spec: string,
  model: CastModel,
): { weights: StatWeights; marked: boolean } | null {
  for (const playstyle of [model.modelName, ...ALTERNATIVE_PLAYSTYLES]) {
    const fresh = new model.constructor(spec, model.contentType, playstyle, model.arrayID);
    const weights = toWeights(fresh.baseStatWeights);
    if (weights) {
      return {
        weights,
        marked: (fresh.baseStatWeights as { defaults?: unknown }).defaults === true,
      };
    }
  }
  return null;
}

function read(element: Element): WeightsState | null {
  let character: Character | null = null;
  let store: Store | null = null;
  for (let fiber = fiberOf(element); fiber; fiber = fiber.return ?? null) {
    const props = fiber.memoizedProps;
    if (!isObject(props)) continue;
    // The character dialog calls it `char`; the tools call it `player`.
    character ??= [props.char, props.player].find(isCharacter) ?? null;
    store ??= isStore(props.store) ? props.store : null;
    if (character && store) break;
  }
  if (!character || !store) return null;

  const content = store.getState().contentType;
  if (content !== 'Raid' && content !== 'Dungeon') return null;
  const model = character.getActiveModel(content);
  const weights = toWeights(model.baseStatWeights);
  if (!weights) return null;

  const defaults = defaultWeights(character.spec, model);
  const other = character.getActiveModel(content === 'Raid' ? 'Dungeon' : 'Raid');
  const otherWeights = toWeights(other.baseStatWeights);
  const otherDefaults = defaultWeights(character.spec, other);
  return {
    spec: character.spec,
    character: typeof character.charName === 'string' ? character.charName : '',
    content,
    weights,
    defaults: defaults?.weights ?? null,
    marksDefaults: defaults?.marked === true,
    simulated: model.modelType?.[content] === 'CastModel',
    otherCustomised:
      otherWeights !== null &&
      otherDefaults !== null &&
      !sameWeights(otherWeights, otherDefaults.weights),
  };
}

export function readWeightsState(element: Element): WeightsState | null {
  try {
    return read(element);
  } catch {
    return null;
  }
}
