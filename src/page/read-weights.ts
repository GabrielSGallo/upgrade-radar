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
import { sameFullWeights, toFullWeights, type FullWeights } from '../core/weights';
import type { WeightsState } from '../core/weights-state';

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
function defaultWeights(spec: string, model: CastModel): FullWeights | null {
  for (const playstyle of [model.modelName, ...ALTERNATIVE_PLAYSTYLES]) {
    const fresh = new model.constructor(spec, model.contentType, playstyle, model.arrayID);
    const weights = toFullWeights(fresh.baseStatWeights);
    if (weights) return weights;
  }
  return null;
}

/** The character shown around an element, and the content this tab is on. */
function locate(element: Element): { character: Character; content: WeightContent } | null {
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
  const content = store?.getState().contentType;
  if (!character || (content !== 'Raid' && content !== 'Dungeon')) return null;
  return { character, content };
}

function read(element: Element): WeightsState | null {
  const found = locate(element);
  if (!found) return null;
  const { character, content } = found;
  const model = character.getActiveModel(content);
  const weights = toFullWeights(model.baseStatWeights);
  if (!weights) return null;

  const other = character.getActiveModel(content === 'Raid' ? 'Dungeon' : 'Raid');
  const otherWeights = toFullWeights(other.baseStatWeights);
  const otherDefaults = defaultWeights(character.spec, other);
  return {
    spec: character.spec,
    content,
    playstyle: model.modelName,
    weights,
    defaults: defaultWeights(character.spec, model),
    simulated: model.modelType?.[content] === 'CastModel',
    otherCustomised:
      otherWeights !== null &&
      otherDefaults !== null &&
      !sameFullWeights(otherWeights, otherDefaults),
  };
}

export function readWeightsState(element: Element): WeightsState | null {
  try {
    return read(element);
  } catch {
    return null;
  }
}

/**
 * Puts weights in use for the content this tab is on, as QE Live's own Save
 * does: a new object on the active model, without the mark of a default.
 */
export function useWeights(element: Element, weights: FullWeights): void {
  try {
    const found = locate(element);
    if (!found) return;
    const model = found.character.getActiveModel(found.content);
    model.baseStatWeights = { intellect: 1, ...weights };
  } catch {
    // The caller reads the state again and sees that nothing changed.
  }
}
