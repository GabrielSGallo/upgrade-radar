import { describe, expect, it } from 'vitest';
import { DEFAULT_RANK_OPTIONS } from '../../src/core/ranking';
import { DEFAULT_PREFERENCES, parsePreferences } from '../../src/ui/preferences';

describe('parsePreferences', () => {
  it('reads valid preferences', () => {
    const saved = {
      options: { contents: ['Raid'], dropTypes: ['drop', 'bonus'], minPercent: 0.5 },
      tab: 'sources',
      minimized: true,
      language: 'pt-BR',
    };
    expect(parsePreferences(saved)).toEqual(saved);
  });

  it.each([null, undefined, 'text', 42])('falls back to defaults for %j', (saved) => {
    expect(parsePreferences(saved)).toEqual(DEFAULT_PREFERENCES);
  });

  it('fills in missing fields', () => {
    expect(parsePreferences({ tab: 'slots' })).toEqual({ ...DEFAULT_PREFERENCES, tab: 'slots' });
  });

  it('drops unknown values and keeps valid ones', () => {
    const parsed = parsePreferences({
      options: { contents: ['Raid', 'PvP', 3], dropTypes: 'drop', minPercent: Number.NaN },
      tab: 'settings',
      minimized: 'yes',
      language: 'fr',
    });
    expect(parsed).toEqual({
      options: {
        contents: ['Raid'],
        dropTypes: DEFAULT_RANK_OPTIONS.dropTypes,
        minPercent: DEFAULT_RANK_OPTIONS.minPercent,
      },
      tab: 'top',
      minimized: false,
      language: null,
    });
  });

  it('ignores a non-object options field', () => {
    expect(parsePreferences({ options: 'all' }).options).toEqual(DEFAULT_RANK_OPTIONS);
  });

  it('keeps explicitly empty filters', () => {
    expect(parsePreferences({ options: { contents: [], dropTypes: [] } }).options).toMatchObject({
      contents: [],
      dropTypes: [],
    });
  });

  it.each(['en', 'pt-BR'])('keeps the chosen language %s', (language) => {
    expect(parsePreferences({ language }).language).toBe(language);
  });
});
