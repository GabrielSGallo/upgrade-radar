import { describe, expect, it } from 'vitest';
import {
  defaultUiLanguage,
  difficultyLabel,
  formatPercent,
  getMessages,
  slotLabel,
  sourceLabel,
  UI_LANGUAGE_LABELS,
  UI_LANGUAGES,
} from '../../src/core/i18n';
import { makeUpgrade } from '../helpers';

const en = getMessages('en-US');
const pt = getMessages('pt-BR');

describe('getMessages', () => {
  it('returns Portuguese for any pt locale and English otherwise', () => {
    expect(getMessages('pt').bestUpgrade).toBe('Melhor upgrade');
    expect(pt.bestUpgrade).toBe('Melhor upgrade');
    expect(getMessages('de-DE').bestUpgrade).toBe('Best upgrade');
  });

  it('pluralises the upgrade count', () => {
    expect(en.upgradeCount(1)).toBe('1 upgrade');
    expect(en.upgradeCount(3)).toBe('3 upgrades');
    expect(pt.upgradeCount(1)).toBe('1 upgrade');
    expect(pt.upgradeCount(2)).toBe('2 upgrades');
  });

  it('has the same keys in every language', () => {
    expect(Object.keys(pt).sort()).toEqual(Object.keys(en).sort());
  });
});

describe('difficultyLabel', () => {
  it('names raid difficulties', () => {
    expect(difficultyLabel(makeUpgrade({ content: 'Raid', difficulty: 3 }), en)).toBe('Mythic');
    expect(difficultyLabel(makeUpgrade({ content: 'Raid', difficulty: 2 }), pt)).toBe('Heroico');
  });

  it('names Mythic+ key levels', () => {
    expect(difficultyLabel(makeUpgrade({ content: 'Dungeon', difficulty: 7 }), en)).toBe('+10');
    expect(difficultyLabel(makeUpgrade({ content: 'Dungeon', difficulty: 0 }), en)).toBe('M0');
  });

  it('returns null when there is nothing to show', () => {
    expect(difficultyLabel(makeUpgrade({ difficulty: null }), en)).toBeNull();
    expect(difficultyLabel(makeUpgrade({ content: 'Raid', difficulty: 99 }), en)).toBeNull();
    expect(difficultyLabel(makeUpgrade({ content: 'Dungeon', difficulty: 99 }), en)).toBeNull();
    expect(difficultyLabel(makeUpgrade({ content: 'Delves', difficulty: 1 }), en)).toBeNull();
  });
});

describe('sourceLabel', () => {
  it('shows the boss and the raid', () => {
    expect(
      sourceLabel(makeUpgrade({ sourceName: "Ula'tek", instanceName: 'Venomous Abyss' }), en),
    ).toBe("Ula'tek · Venomous Abyss");
  });

  it('shows the dungeon alone', () => {
    expect(sourceLabel(makeUpgrade({ sourceName: 'Altar of Fangs', instanceName: null }), en)).toBe(
      'Altar of Fangs',
    );
  });

  it('names crafted and delve items by their content', () => {
    const crafted = makeUpgrade({ content: 'Crafted', sourceName: null, instanceName: null });
    expect(sourceLabel(crafted, pt)).toBe('Criado');
    const delves = makeUpgrade({ content: 'Delves', sourceName: null, instanceName: null });
    expect(sourceLabel(delves, en)).toBe('Delves');
  });

  it('admits an unknown source', () => {
    const unknown = makeUpgrade({ content: 'Raid', sourceName: null, instanceName: null });
    expect(sourceLabel(unknown, pt)).toBe('Fonte desconhecida');
  });
});

describe('slotLabel', () => {
  it('translates known slots and keeps unknown ones', () => {
    expect(slotLabel('Legs', pt)).toBe('Pernas');
    expect(slotLabel('1H Weapon', en)).toBe('One-hand');
    expect(slotLabel('Legs', en)).toBe('Legs');
    expect(slotLabel('Warglaive Weapon', pt)).toBe('Warglaive Weapon');
  });
});

describe('formatPercent', () => {
  it('formats with two decimals and a sign, in the user language', () => {
    expect(formatPercent(2.035, 'en-US')).toBe('+2.04%');
    expect(formatPercent(2.035, 'pt-BR')).toBe('+2,04%');
    expect(formatPercent(0, 'en-US')).toBe('0.00%');
    expect(formatPercent(-0.4, 'en-US')).toBe('-0.40%');
  });
});

describe('UI languages', () => {
  it('defaults to Portuguese for any pt browser and English otherwise', () => {
    expect(defaultUiLanguage('pt-BR')).toBe('pt-BR');
    expect(defaultUiLanguage('pt-PT')).toBe('pt-BR');
    expect(defaultUiLanguage('PT')).toBe('pt-BR');
    expect(defaultUiLanguage('en-US')).toBe('en');
    expect(defaultUiLanguage('de-DE')).toBe('en');
    expect(defaultUiLanguage('')).toBe('en');
  });

  it('has messages and switch labels for every UI language', () => {
    for (const language of UI_LANGUAGES) {
      expect(getMessages(language).title).toBe('Upgrade Radar');
      expect(UI_LANGUAGE_LABELS[language].short).not.toBe('');
    }
    expect(getMessages('en').language).toBe('Language');
    expect(getMessages('pt-BR').language).toBe('Idioma');
  });
});
