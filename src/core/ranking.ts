import type {
  ContentType,
  DropType,
  GameData,
  ReportResult,
  Upgrade,
  UpgradeReport,
} from './types';

/** Maps a browser language (e.g. `pt-BR`) to QE Live's locale keys. */
export function toQeLocale(language: string): string {
  const lang = language.toLowerCase().split('-')[0] ?? 'en';
  const map: Record<string, string> = {
    pt: 'br',
    es: 'es',
    fr: 'fr',
    de: 'de',
    ru: 'ru',
    ko: 'kr',
    zh: 'cn',
  };
  return map[lang] ?? 'en';
}

interface Source {
  sourceKey: string;
  sourceName: string | null;
  instanceName: string | null;
}

function resolveSource(
  result: ReportResult,
  instanceId: number | null,
  encounterId: number | null,
  data: GameData | null,
): Source {
  switch (result.dropLoc) {
    case 'Raid': {
      const raid = instanceId === null ? undefined : data?.raids[instanceId];
      return {
        sourceKey: `raid:${instanceId ?? '?'}:${encounterId ?? '?'}`,
        sourceName: encounterId === null ? null : (raid?.bosses[encounterId] ?? null),
        instanceName: raid?.name ?? null,
      };
    }
    case 'Dungeon':
      return {
        sourceKey: `dungeon:${encounterId ?? '?'}`,
        sourceName: encounterId === null ? null : (data?.dungeons[encounterId] ?? null),
        instanceName: null,
      };
    default:
      return {
        sourceKey: result.dropLoc.toLowerCase(),
        sourceName: null,
        instanceName: null,
      };
  }
}

/** Joins report rows with item data. Works (with fallbacks) without data. */
export function buildUpgrades(
  report: UpgradeReport,
  data: GameData | null,
  locale = 'en',
): Upgrade[] {
  return report.results.map((result) => {
    const item = data?.items[result.item];
    const localName = data?.itemNames[result.item]?.[locale];
    const source = resolveSource(result, item?.instanceId ?? null, item?.encounterId ?? null, data);
    return {
      key: `${result.dropLoc}:${result.item}:${result.dropType}:${result.level}`,
      itemId: result.item,
      name: localName ?? item?.name ?? `#${result.item}`,
      icon: item?.icon ?? '',
      slot: item?.slot ?? '',
      quality: item?.quality ?? 4,
      level: result.level,
      percent: result.percDiff,
      raw: result.rawDiff,
      content: result.dropLoc,
      dropType: result.dropType,
      difficulty: result.dropDifficulty,
      ...source,
    };
  });
}

export interface RankOptions {
  contents: readonly ContentType[];
  /** `base` rows (Crafted, Delves) are always kept when their content is. */
  dropTypes: readonly DropType[];
  /** Only upgrades strictly above this percentage are kept. */
  minPercent: number;
}

export const DEFAULT_RANK_OPTIONS: RankOptions = {
  contents: ['Raid', 'Dungeon', 'Crafted', 'Delves', 'Other'],
  dropTypes: ['drop'],
  minPercent: 0,
};

const DROP_TYPE_ORDER: Record<DropType, number> = { base: 0, drop: 0, max: 1, bonus: 2 };

/** Higher upgrade first; on a tie, the easier way to get it, then by name. */
export function compareUpgrades(a: Upgrade, b: Upgrade): number {
  return (
    b.percent - a.percent ||
    b.raw - a.raw ||
    DROP_TYPE_ORDER[a.dropType] - DROP_TYPE_ORDER[b.dropType] ||
    a.name.localeCompare(b.name) ||
    a.key.localeCompare(b.key)
  );
}

/**
 * Filters and ranks upgrades. Each item appears once per source, as its
 * best variant among the enabled drop types.
 */
export function rankUpgrades(upgrades: readonly Upgrade[], options: RankOptions): Upgrade[] {
  const best = new Map<string, Upgrade>();
  for (const upgrade of upgrades) {
    if (!options.contents.includes(upgrade.content)) continue;
    if (upgrade.dropType !== 'base' && !options.dropTypes.includes(upgrade.dropType)) continue;
    if (!(upgrade.percent > options.minPercent)) continue;
    const id = `${upgrade.sourceKey}:${upgrade.itemId}`;
    const current = best.get(id);
    if (!current || compareUpgrades(upgrade, current) < 0) best.set(id, upgrade);
  }
  return [...best.values()].sort(compareUpgrades);
}

export interface SourceSummary {
  sourceKey: string;
  content: ContentType;
  sourceName: string | null;
  instanceName: string | null;
  best: Upgrade;
  count: number;
  upgrades: Upgrade[];
}

/** Groups ranked upgrades by boss/dungeon, best source first. */
export function groupBySource(ranked: readonly Upgrade[]): SourceSummary[] {
  const groups = new Map<string, SourceSummary>();
  for (const upgrade of ranked) {
    const group = groups.get(upgrade.sourceKey);
    if (group) {
      group.count++;
      group.upgrades.push(upgrade);
    } else {
      groups.set(upgrade.sourceKey, {
        sourceKey: upgrade.sourceKey,
        content: upgrade.content,
        sourceName: upgrade.sourceName,
        instanceName: upgrade.instanceName,
        best: upgrade,
        count: 1,
        upgrades: [upgrade],
      });
    }
  }
  // `ranked` is sorted, so each group's first upgrade is already its best.
  return [...groups.values()].sort((a, b) => compareUpgrades(a.best, b.best) || b.count - a.count);
}

/** The single best upgrade for each slot, best slot first. */
export function bestPerSlot(ranked: readonly Upgrade[]): Upgrade[] {
  const bySlot = new Map<string, Upgrade>();
  for (const upgrade of ranked) {
    const slot = upgrade.slot || '?';
    if (!bySlot.has(slot)) bySlot.set(slot, upgrade);
  }
  return [...bySlot.values()];
}
