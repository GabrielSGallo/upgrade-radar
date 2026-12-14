import { UI_LANGUAGES, type UiLanguage } from '../core/i18n';
import { DEFAULT_RANK_OPTIONS, type RankOptions } from '../core/ranking';
import type { ContentType, DropType } from '../core/types';

export type PanelTab = 'top' | 'sources' | 'slots';

export interface Preferences {
  options: RankOptions;
  tab: PanelTab;
  minimized: boolean;
  /** Panel language picked by the user; null follows the browser. */
  language: UiLanguage | null;
}

export const PREFS_KEY = 'preferences';

export const DEFAULT_PREFERENCES: Preferences = {
  options: DEFAULT_RANK_OPTIONS,
  tab: 'top',
  minimized: false,
  language: null,
};

const TABS: readonly PanelTab[] = ['top', 'sources', 'slots'];
const CONTENTS: readonly ContentType[] = ['Raid', 'Dungeon', 'Crafted', 'Delves', 'Other'];
const DROP_TYPES: readonly DropType[] = ['drop', 'max', 'bonus'];

function pick<T extends string>(value: unknown, allowed: readonly T[]): T[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return allowed.filter((a) => value.includes(a));
}

/**
 * Reads saved preferences defensively: anything missing or invalid (from an
 * older version, or corrupted storage) falls back to the default.
 */
export function parsePreferences(saved: unknown): Preferences {
  if (typeof saved !== 'object' || saved === null) return DEFAULT_PREFERENCES;
  const raw = saved as Record<string, unknown>;
  const options =
    typeof raw.options === 'object' && raw.options !== null
      ? (raw.options as Record<string, unknown>)
      : {};
  const tab = TABS.find((t) => t === raw.tab);
  const minPercent = options.minPercent;

  return {
    options: {
      contents: pick(options.contents, CONTENTS) ?? DEFAULT_RANK_OPTIONS.contents,
      dropTypes: pick(options.dropTypes, DROP_TYPES) ?? DEFAULT_RANK_OPTIONS.dropTypes,
      minPercent:
        typeof minPercent === 'number' && Number.isFinite(minPercent)
          ? minPercent
          : DEFAULT_RANK_OPTIONS.minPercent,
    },
    tab: tab ?? DEFAULT_PREFERENCES.tab,
    minimized: typeof raw.minimized === 'boolean' ? raw.minimized : DEFAULT_PREFERENCES.minimized,
    language: UI_LANGUAGES.find((l) => l === raw.language) ?? DEFAULT_PREFERENCES.language,
  };
}
