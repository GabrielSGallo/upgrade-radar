import { describe, expect, it } from 'vitest';
import { archonUrl, isRetailSpec, savedContent, usesSimulation } from '../../src/core/qe-character';

describe('archonUrl', () => {
  it('links to the page for the spec and content', () => {
    expect(archonUrl('Holy Paladin', 'Raid')).toBe(
      'https://www.archon.gg/wow/builds/holy/paladin/raid/overview/mythic/all-bosses#stats',
    );
    expect(archonUrl('Restoration Druid', 'Dungeon')).toBe(
      'https://www.archon.gg/wow/builds/restoration/druid/mythic-plus/overview/10/all-dungeons/this-week#stats',
    );
  });

  it('has no page for other specs, including Object property names', () => {
    expect(archonUrl('Holy Paladin Classic', 'Raid')).toBeNull();
    expect(archonUrl('toString', 'Raid')).toBeNull();
    expect(isRetailSpec('constructor')).toBe(false);
  });
});

describe('savedContent', () => {
  it.each([
    ['"Dungeon"', 'Dungeon'],
    ['"Raid"', 'Raid'],
    [null, 'Raid'],
    ['not json', 'Raid'],
    ['"Something"', 'Raid'],
  ])('reads %j as %s', (raw, expected) => {
    expect(savedContent(raw)).toBe(expected);
  });
});

describe('usesSimulation', () => {
  const evoker = {
    spec: 'Preservation Evoker',
    activeModelID: { Raid: 0, Dungeon: 1 },
    castModels: [
      { modelType: { Raid: 'CastModel', Dungeon: 'Default' } },
      { modelType: { Raid: 'CastModel', Dungeon: 'Default' } },
    ],
  };
  const paladin = {
    spec: 'Holy Paladin',
    activeModelID: { Raid: 0, Dungeon: 0 },
    castModels: [{ modelType: { Raid: 'Default', Dungeon: 'Default' } }],
  };
  // QE Live stores the list as a JSON string inside JSON.
  const saved = JSON.stringify(JSON.stringify([paladin, evoker]));

  it('follows the active model of the spec, for each content', () => {
    expect(usesSimulation(saved, 'Preservation Evoker', 'Raid')).toBe(true);
    expect(usesSimulation(saved, 'Preservation Evoker', 'Dungeon')).toBe(false);
    expect(usesSimulation(saved, 'Holy Paladin', 'Raid')).toBe(false);
  });

  it('also accepts a plain list', () => {
    expect(usesSimulation(JSON.stringify([evoker]), 'Preservation Evoker', 'Raid')).toBe(true);
  });

  it.each([
    ['nothing saved', null],
    ['broken JSON', '{'],
    ['not a list', '{}'],
    ['odd entries', JSON.stringify([null, 3, { spec: 'Holy Paladin' }])],
    ['no active model', JSON.stringify([{ ...paladin, activeModelID: {} }])],
    ['a missing model', JSON.stringify([{ ...paladin, activeModelID: { Raid: 9 } }])],
    ['a model without a type', JSON.stringify([{ ...paladin, castModels: [{}] }])],
  ])('says no for %s', (_label, raw) => {
    expect(usesSimulation(raw, 'Holy Paladin', 'Raid')).toBe(false);
  });
});
