import { sameWeights } from './weights';
import { toWeights, type WeightsState } from './weights-state';

/** What the character's weights apply to: QE Live keeps one set for each. */
export type WeightContent = 'Raid' | 'Dungeon';

/** Retail healer specs, as QE Live names them → Archon's URL segment. */
const ARCHON_SPECS: Record<string, string> = {
  'Restoration Druid': 'restoration/druid',
  'Preservation Evoker': 'preservation/evoker',
  'Mistweaver Monk': 'mistweaver/monk',
  'Restoration Shaman': 'restoration/shaman',
  'Holy Priest': 'holy/priest',
  'Discipline Priest': 'discipline/priest',
  'Holy Paladin': 'holy/paladin',
};

export function isRetailSpec(spec: string): boolean {
  return Object.hasOwn(ARCHON_SPECS, spec);
}

/**
 * The Archon page showing a spec's stat priority, for the user to open.
 * Upgrade Radar only links to it: Archon's terms don't allow tools to
 * extract data from the site, so the user reads the order and enters it.
 */
export function archonUrl(spec: string, content: WeightContent): string | null {
  const path = isRetailSpec(spec) ? ARCHON_SPECS[spec] : undefined;
  if (!path) return null;
  const page =
    content === 'Raid'
      ? 'raid/overview/mythic/all-bosses'
      : 'mythic-plus/overview/10/all-dungeons/this-week';
  return `https://www.archon.gg/wow/builds/${path}/${page}#stats`;
}

/** Reads a value QE Live saved as JSON; anything unreadable is null. */
function parseSaved(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The content QE Live is set to; it defaults to Raid, as the site does. */
export function savedContent(raw: string | null): WeightContent {
  return parseSaved(raw) === 'Dungeon' ? 'Dungeon' : 'Raid';
}

/** The active model of a saved character. QE Live saves JSON inside JSON. */
function savedModel(
  raw: string | null,
  matches: (character: Record<string, unknown>) => boolean,
  content: WeightContent,
): Record<string, unknown> | null {
  const outer = parseSaved(raw);
  const characters = typeof outer === 'string' ? parseSaved(outer) : outer;
  if (!Array.isArray(characters)) return null;
  const character = characters.filter(isRecord).find(matches);
  if (!character || !Array.isArray(character.castModels) || !isRecord(character.activeModelID)) {
    return null;
  }
  const active = character.activeModelID[content];
  const model: unknown = typeof active === 'number' ? character.castModels[active] : null;
  return isRecord(model) ? model : null;
}

/**
 * True when QE Live scores this spec by simulating its casts ("CastModel")
 * rather than with stat weights, so changing the weights does little.
 * `raw` is QE Live's saved character list.
 */
export function usesSimulation(raw: string | null, spec: string, content: WeightContent): boolean {
  const model = savedModel(raw, (c) => c.spec === spec, content);
  return isRecord(model?.modelType) && model.modelType[content] === 'CastModel';
}

/**
 * True when the browser still holds weights the user edited, but QE Live is
 * using its defaults: it doesn't restore edited weights when a page loads.
 * QE Live marks its own defaults for most specs and drops the mark on
 * edits; for specs it never marks there is no telling, so this says no.
 */
export function savedWeightsDropped(raw: string | null, state: WeightsState): boolean {
  if (!state.marksDefaults || !state.defaults || !sameWeights(state.weights, state.defaults)) {
    return false;
  }
  const model = savedModel(
    raw,
    (c) => c.spec === state.spec && c.charName === state.character,
    state.content,
  );
  const saved = isRecord(model?.baseStatWeights) ? model.baseStatWeights : null;
  const weights = toWeights(saved);
  return (
    saved !== null &&
    saved.defaults !== true &&
    weights !== null &&
    !sameWeights(weights, state.defaults)
  );
}
