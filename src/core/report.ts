import type { ContentType, DropType, ReportResult, UpgradeReport } from './types';

export class ReportNotFoundError extends Error {
  constructor(reportId: string) {
    super(`Report "${reportId}" was not found`);
    this.name = 'ReportNotFoundError';
  }
}

export class InvalidReportError extends Error {
  constructor(reason: string) {
    super(`Invalid report data: ${reason}`);
    this.name = 'InvalidReportError';
  }
}

const REPORT_PATH = /\/upgradereport\/([A-Za-z0-9_-]+)\/?$/;

/** Extracts the report id from a QE Live report URL path, or null. */
export function getReportIdFromPath(pathname: string): string | null {
  return REPORT_PATH.exec(pathname)?.[1] ?? null;
}

const CONTENT_TYPES: readonly ContentType[] = ['Raid', 'Dungeon', 'Crafted', 'Delves'];
const DROP_TYPES: readonly DropType[] = ['drop', 'max', 'bonus'];

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function parseResult(raw: unknown): ReportResult | null {
  if (!isObject(raw)) return null;
  const item = toNumber(raw.item);
  const level = toNumber(raw.level);
  const percDiff = toNumber(raw.percDiff);
  if (item === null || level === null || percDiff === null) return null;

  const loc = toText(raw.dropLoc);
  const dropLoc: ContentType = (CONTENT_TYPES as readonly string[]).includes(loc)
    ? (loc as ContentType)
    : 'Other';
  const type = toText(raw.dropType);
  const dropType: DropType = (DROP_TYPES as readonly string[]).includes(type)
    ? (type as DropType)
    : 'base';

  return {
    item,
    level,
    percDiff,
    rawDiff: toNumber(raw.rawDiff) ?? 0,
    dropLoc,
    dropType,
    dropDifficulty: toNumber(raw.dropDifficulty),
  };
}

/**
 * Validates the payload of `getUpgradeReport.php`.
 * The endpoint sometimes returns the report as a JSON-encoded string, and
 * `{ status: "Report not found" }` while a fresh report is still being saved.
 */
export function parseReport(payload: unknown, reportId: string): UpgradeReport {
  let data: unknown = payload;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      throw new InvalidReportError('payload is not valid JSON');
    }
  }
  if (!isObject(data)) throw new InvalidReportError('payload is not an object');
  if (data.status === 'Report not found') throw new ReportNotFoundError(reportId);
  if (!Array.isArray(data.results)) throw new InvalidReportError('missing "results" array');

  const results = data.results.map(parseResult).filter((r): r is ReportResult => r !== null);

  return {
    id: toText(data.id) || reportId,
    playerName: toText(data.playername),
    realm: toText(data.realm),
    region: toText(data.region),
    spec: toText(data.spec),
    contentType: toText(data.contentType),
    createdAt: toText(data.timeCreated),
    results,
  };
}
