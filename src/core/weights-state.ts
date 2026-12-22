import type { WeightContent } from './qe-character';
import { WEIGHT_STATS, type StatWeights } from './weights';

/** The weights QE Live is really using, as read from the running page. */
export interface WeightsState {
  spec: string;
  character: string;
  /** The Content selected in this tab. */
  content: WeightContent;
  weights: StatWeights;
  /** QE Live's own defaults for the same spec, content and playstyle. */
  defaults: StatWeights | null;
  /** QE Live simulates this spec here, so weights matter little. */
  simulated: boolean;
  /** QE Live marks its defaults for this spec, so edits can be told apart. */
  marksDefaults: boolean;
  /** The other content is using weights that differ from its defaults. */
  otherCustomised: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Picks the secondary weights out of a QE Live object; null if incomplete. */
export function toWeights(value: unknown): StatWeights | null {
  if (!isRecord(value)) return null;
  const weights = {} as StatWeights;
  for (const stat of WEIGHT_STATS) {
    const weight = value[stat];
    if (typeof weight !== 'number' || !Number.isFinite(weight)) return null;
    weights[stat] = weight;
  }
  return weights;
}

/** Validates what the page script answered; it runs among the page's code. */
export function parseWeightsState(json: unknown): WeightsState | null {
  if (typeof json !== 'string') return null;
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(raw)) return null;
  const weights = toWeights(raw.weights);
  const { spec, character, content } = raw;
  if (!weights || typeof spec !== 'string') return null;
  if (content !== 'Raid' && content !== 'Dungeon') return null;
  return {
    spec,
    character: typeof character === 'string' ? character : '',
    content,
    weights,
    defaults: toWeights(raw.defaults),
    simulated: raw.simulated === true,
    marksDefaults: raw.marksDefaults === true,
    otherCustomised: raw.otherCustomised === true,
  };
}
