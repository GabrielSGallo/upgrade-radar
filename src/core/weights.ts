/** Secondary stats QE Live lets you weigh, named as its form names them. */
export const WEIGHT_STATS = ['crit', 'haste', 'mastery', 'versatility'] as const;
export type WeightStat = (typeof WEIGHT_STATS)[number];
export type StatWeights = Record<WeightStat, number>;

/** English in every language: the names QE Live and Archon both show. */
export const STAT_NAMES: Record<WeightStat, string> = {
  crit: 'Crit',
  haste: 'Haste',
  mastery: 'Mastery',
  versatility: 'Versatility',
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
