import { describe, expect, it } from 'vitest';
import {
  extractDungeons,
  extractGameData,
  extractItemNames,
  extractItems,
  extractRaids,
  isUsableGameData,
} from '../../src/core/game-data';
import { BUNDLE_URL, bundleFixture } from '../helpers';

const bundle = bundleFixture();

describe('extractItems', () => {
  const items = extractItems(bundle);

  it('reads every item of the item database', () => {
    expect(
      Object.keys(items)
        .map(Number)
        .sort((a, b) => a - b),
    ).toEqual([158366, 237828, 248583, 268265, 270164, 271878, 277001, 999001]);
  });

  it('keeps name, icon, slot, quality and the first source', () => {
    expect(items[271878]).toEqual({
      id: 271878,
      name: 'Chausses of Unbound Rancor',
      icon: 'inv_pant_plate_raiddeathknightulatek_d_01',
      slot: 'Legs',
      quality: 4,
      instanceId: 1320,
      encounterId: 2895,
    });
  });

  it('decodes escapes inside the JSON literal', () => {
    expect(items[270164]?.name).toBe("Fang of Nek'zali");
    expect(items[277001]?.name).toBe('Altar Keeper’s Ring');
  });

  it('prefers the largest database when ids collide', () => {
    expect(items[271878]?.name).not.toBe('Classic Duplicate');
  });

  it('handles items without a source', () => {
    expect(items[999001]).toMatchObject({ instanceId: null, encounterId: null });
  });

  it('returns an empty map when there is no item database', () => {
    expect(extractItems("var a=JSON.parse('{\"x\":1}');JSON.parse('unterminated")).toEqual({});
  });

  it('falls back to defaults for missing optional fields', () => {
    const items2 = extractItems(
      'JSON.parse(\'[{"id":1,"name":"Bare","slot":"Head","sources":"none"},{"id":"bad"},null]\')',
    );
    expect(items2).toEqual({
      1: {
        id: 1,
        name: 'Bare',
        icon: '',
        slot: 'Head',
        quality: 4,
        instanceId: null,
        encounterId: null,
      },
    });
  });
});

describe('extractRaids', () => {
  const raids = extractRaids(bundle);

  it('reads raid names, boss order and boss names', () => {
    expect(raids[1320]).toEqual({
      id: 1320,
      name: 'Venomous Abyss',
      bossOrder: [2888, 2895],
      bosses: { 2888: "Nek'zali", 2895: "Ula'tek" },
    });
  });

  it('supports quoted negative keys', () => {
    expect(raids[1273]?.bossOrder).toEqual([2607, -54]);
    expect(raids[1273]?.bosses[-54]).toBe('Trash Drops');
  });

  it('reads every raid', () => {
    expect(Object.keys(raids).map(Number).sort()).toEqual([1273, 1320, 317]);
  });
});

describe('extractDungeons', () => {
  it('reads the retail Mythic+ dungeon names', () => {
    expect(extractDungeons(bundle)).toEqual({
      1322: 'Altar of Fangs',
      1030: 'Temple of Sethraliss',
    });
  });

  it('returns an empty map when the structure is missing', () => {
    expect(extractDungeons('var x={}')).toEqual({});
  });
});

describe('extractItemNames', () => {
  const items = extractItems(bundle);
  const names = extractItemNames(bundle, items);

  it('reads localised names for known items', () => {
    expect(names[271878]).toMatchObject({
      en: 'Chausses of Unbound Rancor',
      br: 'Chausses do Rancor Liberto',
      ru: 'Шоссы',
    });
    expect(names[270164]?.br).toBe('Presa de Nekâzali ç');
  });

  it('drops empty translations', () => {
    expect(names[271878]).not.toHaveProperty('cn');
  });

  it('ignores ids that are not items or whose English name differs', () => {
    expect(names).not.toHaveProperty('2895');
    expect(names).not.toHaveProperty('268265');
  });
});

describe('extractGameData', () => {
  it('keeps only the requested locale', () => {
    const data = extractGameData(bundle, BUNDLE_URL, 'br');
    expect(data.version).toBe(BUNDLE_URL);
    expect(data.itemNames).toEqual({
      271878: { br: 'Chausses do Rancor Liberto' },
      158366: { br: 'Elo de Arenito Carregado' },
      270164: { br: 'Presa de Nekâzali ç' },
    });
  });

  it('skips localised names for English', () => {
    expect(extractGameData(bundle, BUNDLE_URL).itemNames).toEqual({});
  });

  it('reports whether the data is usable', () => {
    expect(isUsableGameData(extractGameData(bundle, BUNDLE_URL))).toBe(true);
    expect(isUsableGameData(extractGameData('nothing here', BUNDLE_URL))).toBe(false);
  });
});
