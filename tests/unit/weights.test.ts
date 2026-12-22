import { describe, expect, it } from 'vitest';
import {
  sameWeights,
  toggleInOrder,
  weightsFromOrder,
  type StatWeights,
} from '../../src/core/weights';

const HOLY_PALADIN: StatWeights = { crit: 0.595, haste: 0.587, mastery: 0.72, versatility: 0.54 };

describe('toggleInOrder', () => {
  it('adds stats in the order they are picked and takes them out again', () => {
    let order = toggleInOrder([], 'mastery');
    order = toggleInOrder(order, 'haste');
    order = toggleInOrder(order, 'crit');
    expect(order).toEqual(['mastery', 'haste', 'crit']);
    expect(toggleInOrder(order, 'haste')).toEqual(['mastery', 'crit']);
  });
});

describe('weightsFromOrder', () => {
  it('hands out the current weights in priority order', () => {
    expect(weightsFromOrder(HOLY_PALADIN, ['mastery', 'haste', 'crit', 'versatility'])).toEqual({
      mastery: 0.72,
      haste: 0.595,
      crit: 0.587,
      versatility: 0.54,
    });
  });

  it('never invents values, so applying it twice or in another order is safe', () => {
    const once = weightsFromOrder(HOLY_PALADIN, ['versatility', 'crit', 'haste', 'mastery']);
    expect(once).not.toBeNull();
    expect(Object.values(once ?? {}).sort()).toEqual(Object.values(HOLY_PALADIN).sort());
    expect(
      weightsFromOrder(once ?? HOLY_PALADIN, ['mastery', 'crit', 'haste', 'versatility']),
    ).toEqual(HOLY_PALADIN);
  });

  it('keeps equal weights equal', () => {
    const tied: StatWeights = { crit: 0.5, haste: 0.5, mastery: 0.7, versatility: 0.4 };
    expect(weightsFromOrder(tied, ['haste', 'mastery', 'crit', 'versatility'])).toEqual({
      haste: 0.7,
      mastery: 0.5,
      crit: 0.5,
      versatility: 0.4,
    });
  });

  it('waits until every stat is placed once', () => {
    expect(weightsFromOrder(HOLY_PALADIN, [])).toBeNull();
    expect(weightsFromOrder(HOLY_PALADIN, ['mastery', 'haste', 'crit'])).toBeNull();
    expect(weightsFromOrder(HOLY_PALADIN, ['mastery', 'mastery', 'crit', 'haste'])).toBeNull();
  });

  it('does not change its input', () => {
    const input = { ...HOLY_PALADIN };
    weightsFromOrder(input, ['versatility', 'crit', 'haste', 'mastery']);
    expect(input).toEqual(HOLY_PALADIN);
  });
});

describe('sameWeights', () => {
  it('compares every stat', () => {
    expect(sameWeights(HOLY_PALADIN, { ...HOLY_PALADIN })).toBe(true);
    expect(sameWeights(HOLY_PALADIN, { ...HOLY_PALADIN, versatility: 0.55 })).toBe(false);
  });
});
