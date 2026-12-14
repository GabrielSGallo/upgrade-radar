/**
 * Extracts the game data that QE Live ships inside its JavaScript bundle:
 * the item database, raid bosses and Mythic+ dungeon names.
 *
 * QE Live has no public API for this data, so we read it from the same
 * bundle the page already loaded. Each extractor is independent and
 * tolerant: if one structure changes, the others keep working and the UI
 * falls back to item ids and generic labels.
 */
import { decodeJsString, readJsStringLiteral } from './js-string';
import type { GameData, ItemInfo, RaidInstance } from './types';

const STRING = '"((?:[^"\\\\]|\\\\.)*)"';
const KEY = '(-?\\d+|"-?\\d+")';

function parseKey(key: string): number {
  return Number(key.replace(/"/g, ''));
}

function parsePairs(body: string): Record<number, string> {
  const pairs: Record<number, string> = {};
  const re = new RegExp(`${KEY}:${STRING}`, 'g');
  for (const m of body.matchAll(re)) {
    pairs[parseKey(m[1] ?? '')] = decodeJsString(m[2] ?? '');
  }
  return pairs;
}

function parseNumberList(body: string): number[] {
  return body
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(parseKey)
    .filter((n) => Number.isFinite(n));
}

interface RawItem {
  id?: unknown;
  name?: unknown;
  icon?: unknown;
  slot?: unknown;
  quality?: unknown;
  sources?: unknown;
}

function toItemInfo(raw: RawItem): ItemInfo | null {
  if (typeof raw.id !== 'number' || typeof raw.name !== 'string') return null;
  const source =
    Array.isArray(raw.sources) && typeof raw.sources[0] === 'object' && raw.sources[0] !== null
      ? (raw.sources[0] as { instanceId?: unknown; encounterId?: unknown })
      : null;
  return {
    id: raw.id,
    name: raw.name,
    icon: typeof raw.icon === 'string' ? raw.icon : '',
    slot: typeof raw.slot === 'string' ? raw.slot : '',
    quality: typeof raw.quality === 'number' ? raw.quality : 4,
    instanceId: typeof source?.instanceId === 'number' ? source.instanceId : null,
    encounterId: typeof source?.encounterId === 'number' ? source.encounterId : null,
  };
}

/**
 * Finds item databases embedded as `JSON.parse('[{"id":…}]')` literals.
 * Larger databases win on id collisions (the retail one is the largest).
 */
export function extractItems(bundle: string): Record<number, ItemInfo> {
  const candidates: unknown[][] = [];
  const marker = 'JSON.parse(';
  let index = bundle.indexOf(marker);
  while (index !== -1) {
    const quoteAt = index + marker.length;
    const literal = readJsStringLiteral(bundle, quoteAt);
    if (literal) {
      const { body } = literal;
      if (body.startsWith('[{"id":') && body.includes('"slot":') && body.includes('"sources":')) {
        try {
          const parsed: unknown = JSON.parse(decodeJsString(body));
          if (Array.isArray(parsed)) candidates.push(parsed);
        } catch {
          // Not an item database after all; ignore.
        }
      }
      index = bundle.indexOf(marker, literal.end);
    } else {
      index = bundle.indexOf(marker, quoteAt);
    }
  }

  candidates.sort((a, b) => a.length - b.length);
  const items: Record<number, ItemInfo> = {};
  for (const list of candidates) {
    for (const raw of list) {
      if (typeof raw !== 'object' || raw === null) continue;
      const info = toItemInfo(raw);
      if (info) items[info.id] = info;
    }
  }
  return items;
}

/** Finds raid definitions: `1320:{name:"…",bossOrder:[…],bosses:{2888:"…",…}}`. */
export function extractRaids(bundle: string): Record<number, RaidInstance> {
  const re = new RegExp(
    `${KEY}:\\{name:${STRING},bossOrder:\\[([-\\d,"]*)\\],bosses:\\{([^{}]*)\\}\\}`,
    'g',
  );
  const raids: Record<number, RaidInstance> = {};
  for (const m of bundle.matchAll(re)) {
    const id = parseKey(m[1] ?? '');
    raids[id] = {
      id,
      name: decodeJsString(m[2] ?? ''),
      bossOrder: parseNumberList(m[3] ?? ''),
      bosses: parsePairs(m[4] ?? ''),
    };
  }
  return raids;
}

/**
 * Finds Mythic+ dungeon names. QE Live keys dungeons under instance `-1`:
 * `"-1":{Retail:{bossOrder:[],bossOrderMythicPlus:[…],1322:"Altar of Fangs",…}`.
 */
export function extractDungeons(bundle: string): Record<number, string> {
  const re = /"-1":\{Retail:\{bossOrder:\[[^\]]*\],bossOrderMythicPlus:\[[^\]]*\],([^{}]*)\}/g;
  const dungeons: Record<number, string> = {};
  for (const m of bundle.matchAll(re)) {
    Object.assign(dungeons, parsePairs(m[1] ?? ''));
  }
  return dungeons;
}

/**
 * Finds localised item names: `270175:{cn:"",en:"…",br:"…",…}`.
 * An entry is only kept when its English name matches the item database,
 * so ids of other kinds (spells, bosses) can never rename an item.
 */
export function extractItemNames(
  bundle: string,
  items: Record<number, ItemInfo>,
): Record<number, Record<string, string>> {
  const entry = new RegExp(`(\\d+):\\{((?:[a-z]{2}:${STRING},?)+)\\}`, 'g');
  const field = new RegExp(`([a-z]{2}):${STRING}`, 'g');
  const names: Record<number, Record<string, string>> = {};
  for (const m of bundle.matchAll(entry)) {
    const id = Number(m[1]);
    const item = items[id];
    if (!item) continue;
    const locales: Record<string, string> = {};
    for (const f of (m[2] ?? '').matchAll(field)) {
      const value = decodeJsString(f[2] ?? '');
      if (value) locales[f[1] ?? ''] = value;
    }
    if (locales.en === item.name) names[id] = locales;
  }
  return names;
}

/**
 * Extracts everything the panel needs. Only names in `locale` are kept,
 * which keeps the cached data small (English names live in `items`).
 */
export function extractGameData(bundle: string, version: string, locale = 'en'): GameData {
  const items = extractItems(bundle);
  const itemNames: Record<number, Record<string, string>> = {};
  if (locale !== 'en') {
    for (const [id, names] of Object.entries(extractItemNames(bundle, items))) {
      const name = names[locale];
      if (name) itemNames[Number(id)] = { [locale]: name };
    }
  }
  return {
    version,
    items,
    raids: extractRaids(bundle),
    dungeons: extractDungeons(bundle),
    itemNames,
  };
}

/** True when the extraction found enough data to be worth caching. */
export function isUsableGameData(data: GameData): boolean {
  return Object.keys(data.items).length > 0;
}
