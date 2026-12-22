/** Secondary stats QE Live lets you weigh, named as its form names them. */
export const WEIGHT_STATS = ['crit', 'haste', 'mastery', 'versatility'] as const;
export type WeightStat = (typeof WEIGHT_STATS)[number];
export type StatWeights = Record<WeightStat, number>;

/** Everything QE Live's form can change: leech isn't part of a priority. */
export const ALL_STATS = [...WEIGHT_STATS, 'leech'] as const;
export type AnyStat = (typeof ALL_STATS)[number];
export type FullWeights = Record<AnyStat, number>;

/** The largest weight QE Live accepts. */
const MAX_WEIGHT = 2;

/** English in every language: the names QE Live and Archon both show. */
export const STAT_NAMES: Record<AnyStat, string> = {
  crit: 'Crit',
  haste: 'Haste',
  mastery: 'Mastery',
  versatility: 'Versatility',
  leech: 'Leech',
};

/** Adds a stat at the end of the order, or takes it out if already there. */
export function toggleInOrder(order: readonly WeightStat[], stat: WeightStat): WeightStat[] {
  return order.includes(stat) ? order.filter((s) => s !== stat) : [...order, stat];
}

/**
 * Hands the weights already in use to the stats in priority order: the first
 * stat gets the highest weight, and so on.
 *
 * A priority list says which stat comes first, not by how much. Reusing the
 * current values keeps QE Live's scale, instead of inventing numbers.
 * Returns null until the order covers every stat.
 */
export function weightsFromOrder(
  current: StatWeights,
  order: readonly WeightStat[],
): StatWeights | null {
  if (new Set(order).size !== WEIGHT_STATS.length) return null;
  const values = WEIGHT_STATS.map((stat) => current[stat]).sort((a, b) => b - a);
  const result = { ...current };
  order.forEach((stat, rank) => {
    result[stat] = values[rank] ?? current[stat];
  });
  return result;
}

export function sameWeights(a: StatWeights, b: StatWeights): boolean {
  return WEIGHT_STATS.every((stat) => a[stat] === b[stat]);
}

export function sameFullWeights(a: FullWeights, b: FullWeights): boolean {
  return ALL_STATS.every((stat) => a[stat] === b[stat]);
}

/** Picks the weights out of unknown data; null if any is missing or odd. */
export function toFullWeights(value: unknown): FullWeights | null {
  if (typeof value !== 'object' || value === null) return null;
  const source = value as Record<string, unknown>;
  const weights = {} as FullWeights;
  for (const stat of ALL_STATS) {
    const weight = source[stat];
    if (typeof weight !== 'number' || !(weight >= 0 && weight <= MAX_WEIGHT)) return null;
    weights[stat] = weight;
  }
  return weights;
}
