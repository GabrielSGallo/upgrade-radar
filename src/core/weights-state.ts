import type { WeightContent } from './qe-character';
import { sameFullWeights, toFullWeights, type FullWeights } from './weights';

/** The weights QE Live is really using, as read from the running page. */
export interface WeightsState {
  spec: string;
  /** The Content selected in this tab. */
  content: WeightContent;
  playstyle: string;
  weights: FullWeights;
  /** QE Live's own defaults for the same spec, content and playstyle. */
  defaults: FullWeights | null;
  /** QE Live simulates this spec here, so weights matter little. */
  simulated: boolean;
  /** The other content is using weights that differ from its defaults. */
  otherCustomised: boolean;
}

/** True or false when the defaults are known, null when there is no telling. */
export function isCustomised({ weights, defaults }: WeightsState): boolean | null {
  return defaults && !sameFullWeights(weights, defaults);
}

/** Validates what the page script answered; it runs among the page's code. */
export function parseWeightsState(json: unknown): WeightsState | null {
  if (typeof json !== 'string') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const raw = parsed as Record<string, unknown>;
  const weights = toFullWeights(raw.weights);
  const { spec, content, playstyle } = raw;
  if (!weights || typeof spec !== 'string') return null;
  if (content !== 'Raid' && content !== 'Dungeon') return null;
  return {
    spec,
    content,
    playstyle: typeof playstyle === 'string' ? playstyle : '',
    weights,
    defaults: toFullWeights(raw.defaults),
    simulated: raw.simulated === true,
    otherCustomised: raw.otherCustomised === true,
  };
}
