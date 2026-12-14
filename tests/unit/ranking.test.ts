import { describe, expect, it } from 'vitest';
import {
  bestPerSlot,
  buildUpgrades,
  compareUpgrades,
  DEFAULT_RANK_OPTIONS,
  groupBySource,
  rankUpgrades,
  toQeLocale,
  type RankOptions,
} from '../../src/core/ranking';
import { gameDataFixture, makeUpgrade, reportFixture } from '../helpers';

const ALL_TYPES: RankOptions = { ...DEFAULT_RANK_OPTIONS, dropTypes: ['drop', 'max', 'bonus'] };

describe('toQeLocale', () => {
  it.each([
    ['pt-BR', 'br'],
    ['pt', 'br'],
    ['es-MX', 'es'],
    ['fr', 'fr'],
    ['de-DE', 'de'],
    ['ru', 'ru'],
    ['ko-KR', 'kr'],
    ['zh-CN', 'cn'],
    ['en-US', 'en'],
    ['it-IT', 'en'],
    ['', 'en'],
  ])('maps %s to %s', (language, locale) => {
    expect(toQeLocale(language)).toBe(locale);
  });
});

describe('buildUpgrades', () => {
  const report = reportFixture();

  it('joins report rows with item data and sources', () => {
    const upgrades = buildUpgrades(report, gameDataFixture());
    expect(upgrades).toHaveLength(report.results.length);
    expect(upgrades[0]).toEqual({
      key: 'Raid:271878:drop:344',
      itemId: 271878,
      name: 'Chausses of Unbound Rancor',
      icon: 'inv_pant_plate_raiddeathknightulatek_d_01',
      slot: 'Legs',
      quality: 4,
      level: 344,
      percent: 2.035,
      raw: 7121,
      content: 'Raid',
      dropType: 'drop',
      difficulty: 3,
      sourceName: "Ula'tek",
      instanceName: 'Venomous Abyss',
      sourceKey: 'raid:1320:2895',
    });
  });

  it('names dungeons, crafted and delve sources', () => {
    const upgrades = buildUpgrades(report, gameDataFixture());
    const byItem = (id: number) => upgrades.find((u) => u.itemId === id);
    expect(byItem(277001)).toMatchObject({
      sourceName: 'Altar of Fangs',
      sourceKey: 'dungeon:1322',
    });
    expect(byItem(237828)).toMatchObject({ sourceName: null, sourceKey: 'crafted' });
    expect(byItem(248583)).toMatchObject({ sourceName: null, sourceKey: 'delves' });
  });

  it('uses localised names when available', () => {
    const upgrades = buildUpgrades(report, gameDataFixture('br'), 'br');
    expect(upgrades[0]?.name).toBe('Chausses do Rancor Liberto');
    // Items without a translation keep their English name.
    expect(upgrades.find((u) => u.itemId === 268265)?.name).toBe('Aqirbane Reliquary');
  });

  it('falls back to ids and generic sources without item data', () => {
    const upgrades = buildUpgrades(report, null);
    expect(upgrades[0]).toMatchObject({
      name: '#271878',
      icon: '',
      slot: '',
      quality: 4,
      sourceName: null,
      instanceName: null,
      sourceKey: 'raid:?:?',
    });
    expect(upgrades.find((u) => u.content === 'Dungeon')?.sourceKey).toBe('dungeon:?');
  });

  it('handles bosses and dungeons missing from the data', () => {
    const data = gameDataFixture();
    data.raids = {};
    data.dungeons = {};
    const upgrades = buildUpgrades(report, data);
    expect(upgrades[0]).toMatchObject({
      sourceName: null,
      instanceName: null,
      sourceKey: 'raid:1320:2895',
    });
    expect(upgrades.find((u) => u.itemId === 277001)?.sourceName).toBeNull();
  });
});

describe('rankUpgrades', () => {
  const upgrades = buildUpgrades(reportFixture(), gameDataFixture());

  it('ranks by upgrade, keeping only positive upgrades as they drop by default', () => {
    const ranked = rankUpgrades(upgrades, DEFAULT_RANK_OPTIONS);
    expect(ranked.map((u) => [u.itemId, u.dropType])).toEqual([
      [271878, 'drop'],
      [277001, 'drop'],
      [248583, 'base'],
      [268265, 'drop'],
    ]);
  });

  it('keeps one entry per item and source, preferring the easiest variant on ties', () => {
    const ranked = rankUpgrades(upgrades, ALL_TYPES);
    const chausses = ranked.filter((u) => u.itemId === 271878);
    expect(chausses).toHaveLength(1);
    expect(chausses[0]?.dropType).toBe('drop');
    // When upgrading is what makes it better, the better variant wins.
    expect(ranked.find((u) => u.itemId === 158366)?.dropType).toBe('bonus');
    expect(ranked.find((u) => u.itemId === 270164)?.dropType).toBe('max');
  });

  it('filters by content type', () => {
    const ranked = rankUpgrades(upgrades, { ...ALL_TYPES, contents: ['Dungeon'] });
    expect(new Set(ranked.map((u) => u.content))).toEqual(new Set(['Dungeon']));
  });

  it('applies the minimum percentage', () => {
    const ranked = rankUpgrades(upgrades, { ...ALL_TYPES, minPercent: 1 });
    expect(ranked.map((u) => u.itemId)).toEqual([271878, 270164]);
  });

  it('returns nothing when every filter is off', () => {
    expect(rankUpgrades(upgrades, { contents: [], dropTypes: [], minPercent: 0 })).toEqual([]);
  });
});

describe('compareUpgrades', () => {
  it('breaks ties by raw value, then drop type, then name', () => {
    const a = makeUpgrade({ percent: 1, raw: 10, name: 'B' });
    const b = makeUpgrade({ percent: 1, raw: 20, name: 'A' });
    expect(compareUpgrades(a, b)).toBeGreaterThan(0);

    const drop = makeUpgrade({ percent: 1, raw: 10, dropType: 'drop', name: 'Z' });
    const bonus = makeUpgrade({ percent: 1, raw: 10, dropType: 'bonus', name: 'A' });
    expect(compareUpgrades(drop, bonus)).toBeLessThan(0);

    const alpha = makeUpgrade({ percent: 1, raw: 10, name: 'Alpha' });
    const beta = makeUpgrade({ percent: 1, raw: 10, name: 'Beta' });
    expect(compareUpgrades(alpha, beta)).toBeLessThan(0);
  });

  it('is deterministic for otherwise identical upgrades', () => {
    const a = makeUpgrade({ key: 'a', name: 'Same' });
    const b = makeUpgrade({ key: 'b', name: 'Same' });
    expect(compareUpgrades(a, b)).toBeLessThan(0);
    expect(compareUpgrades(b, a)).toBeGreaterThan(0);
  });
});

describe('groupBySource', () => {
  it('groups by source with the best source first', () => {
    const ranked = rankUpgrades(buildUpgrades(reportFixture(), gameDataFixture()), ALL_TYPES);
    const groups = groupBySource(ranked);
    expect(groups.map((g) => [g.sourceKey, g.count])).toEqual([
      ['raid:1320:2895', 2],
      ['raid:1320:2888', 1],
      ['dungeon:1322', 1],
      ['dungeon:1030', 1],
      ['delves', 1],
    ]);
    expect(groups[0]).toMatchObject({
      content: 'Raid',
      sourceName: "Ula'tek",
      instanceName: 'Venomous Abyss',
    });
    expect(groups[0]?.best.itemId).toBe(271878);
    expect(groups[0]?.upgrades.map((u) => u.itemId)).toEqual([271878, 268265]);
  });

  it('puts the source with more upgrades first on a tie', () => {
    const one = makeUpgrade({ sourceKey: 'a', percent: 1, raw: 1, name: 'x', key: 'k1' });
    const two = makeUpgrade({ sourceKey: 'b', percent: 1, raw: 1, name: 'x', key: 'k1' });
    const twoMore = makeUpgrade({ sourceKey: 'b', percent: 0.5 });
    expect(groupBySource([one, two, twoMore]).map((g) => g.sourceKey)).toEqual(['b', 'a']);
  });
});

describe('bestPerSlot', () => {
  it('keeps the best upgrade of each slot', () => {
    const ranked = rankUpgrades(buildUpgrades(reportFixture(), gameDataFixture()), ALL_TYPES);
    expect(bestPerSlot(ranked).map((u) => [u.slot, u.itemId])).toEqual([
      ['Legs', 271878],
      ['Trinket', 270164],
      ['Finger', 277001],
      ['Neck', 268265],
    ]);
  });

  it('groups items with an unknown slot together', () => {
    const a = makeUpgrade({ slot: '', percent: 2 });
    const b = makeUpgrade({ slot: '', percent: 1 });
    expect(bestPerSlot([a, b])).toEqual([a]);
  });
});
