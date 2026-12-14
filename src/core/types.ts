/** Where an upgrade comes from, as QE Live labels it in `dropLoc`. */
export type ContentType = 'Raid' | 'Dungeon' | 'Crafted' | 'Delves' | 'Other';

/**
 * How the item is obtained in QE Live's report:
 * - `drop`: as it drops
 * - `max`: the drop upgraded to the top of its track
 * - `bonus`: an upgraded bonus roll
 * - `base`: content with a single entry per item (Crafted, Delves)
 */
export type DropType = 'drop' | 'max' | 'bonus' | 'base';

/** One row of `results` in QE Live's report JSON, validated. */
export interface ReportResult {
  item: number;
  level: number;
  /** Upgrade in percent, e.g. 2.035 means +2.035%. */
  percDiff: number;
  /** Upgrade in the spec's raw unit (HPS for healers). */
  rawDiff: number;
  dropLoc: ContentType;
  dropType: DropType;
  /** Raid: 0 LFR … 3 Mythic. Dungeon: index of the key level button. */
  dropDifficulty: number | null;
}

export interface UpgradeReport {
  id: string;
  playerName: string;
  realm: string;
  region: string;
  spec: string;
  contentType: string;
  createdAt: string;
  results: ReportResult[];
}

/** Item data extracted from QE Live's own item database. */
export interface ItemInfo {
  id: number;
  name: string;
  icon: string;
  slot: string;
  quality: number;
  instanceId: number | null;
  encounterId: number | null;
}

export interface RaidInstance {
  id: number;
  name: string;
  bossOrder: number[];
  bosses: Record<number, string>;
}

export interface GameData {
  /** Identifies the QE Live build the data came from; used as cache key. */
  version: string;
  items: Record<number, ItemInfo>;
  raids: Record<number, RaidInstance>;
  dungeons: Record<number, string>;
  /** Localised item names: itemId → { locale → name }. */
  itemNames: Record<number, Record<string, string>>;
}

/** A report row joined with item data, ready to rank and display. */
export interface Upgrade {
  key: string;
  itemId: number;
  name: string;
  icon: string;
  slot: string;
  quality: number;
  level: number;
  percent: number;
  raw: number;
  content: ContentType;
  dropType: DropType;
  difficulty: number | null;
  /** Boss or dungeon name, when known. */
  sourceName: string | null;
  /** Raid instance name, when the source is a raid boss. */
  instanceName: string | null;
  /** Stable id of the source (boss/dungeon/content), for grouping. */
  sourceKey: string;
}
