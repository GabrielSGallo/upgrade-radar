import { describe, expect, it } from 'vitest';
import {
  getReportIdFromPath,
  InvalidReportError,
  parseReport,
  ReportNotFoundError,
} from '../../src/core/report';
import { reportPayload } from '../helpers';

describe('getReportIdFromPath', () => {
  it.each([
    ['/live/upgradereport/abcdefghijkl', 'abcdefghijkl'],
    ['/live/upgradereport/abcdefghijkl/', 'abcdefghijkl'],
    ['/ptr/upgradereport/abc_123-x', 'abc_123-x'],
  ])('finds the id in %s', (path, id) => {
    expect(getReportIdFromPath(path)).toBe(id);
  });

  it.each(['/live/upgradefinder', '/live/upgradereport/', '/live/upgradereport/a/b', '/'])(
    'returns null for %s',
    (path) => {
      expect(getReportIdFromPath(path)).toBeNull();
    },
  );
});

describe('parseReport', () => {
  it('reads the report metadata', () => {
    const report = parseReport(reportPayload(), 'ignored');
    expect(report).toMatchObject({
      id: 'testreport01',
      playerName: 'Testadin',
      realm: 'Test Realm',
      region: 'US',
      spec: 'Holy Paladin',
      contentType: 'Raid',
      createdAt: 'Mon, 14 Dec 2026 19:46:53 GMT',
    });
    expect(report.results).toHaveLength(13);
  });

  it('normalises result rows', () => {
    const { results } = parseReport(reportPayload(), 'x');
    expect(results[0]).toEqual({
      item: 271878,
      level: 344,
      percDiff: 2.035,
      rawDiff: 7121,
      dropLoc: 'Raid',
      dropType: 'drop',
      dropDifficulty: 3,
    });
    // Crafted and Delves rows have no dropType and an empty difficulty.
    expect(results.find((r) => r.dropLoc === 'Delves')).toMatchObject({
      dropType: 'base',
      dropDifficulty: null,
    });
  });

  it('accepts the report as a JSON-encoded string', () => {
    const report = parseReport(JSON.stringify(reportPayload()), 'x');
    expect(report.results).toHaveLength(13);
  });

  it('accepts numeric strings and maps unknown content to Other', () => {
    const report = parseReport(
      { results: [{ item: '5', level: '300', percDiff: '1.5', dropLoc: 'PvP', dropType: 'x' }] },
      'fallback-id',
    );
    expect(report.id).toBe('fallback-id');
    expect(report.results[0]).toEqual({
      item: 5,
      level: 300,
      percDiff: 1.5,
      rawDiff: 0,
      dropLoc: 'Other',
      dropType: 'base',
      dropDifficulty: null,
    });
  });

  it('skips malformed rows instead of failing', () => {
    const report = parseReport(
      {
        results: [
          null,
          'row',
          { item: 1 },
          { item: 2, level: 300, percDiff: 'n/a' },
          { item: 3, level: 300, percDiff: 1 },
        ],
      },
      'x',
    );
    expect(report.results.map((r) => r.item)).toEqual([3]);
  });

  it('throws ReportNotFoundError while the report is not saved yet', () => {
    expect(() => parseReport({ status: 'Report not found' }, 'abc')).toThrow(ReportNotFoundError);
  });

  it.each([
    ['invalid JSON text', '{nope'],
    ['a non-object', 42],
    ['an array', []],
    ['an object without results', { id: 'x' }],
  ])('throws InvalidReportError for %s', (_label, payload) => {
    expect(() => parseReport(payload, 'x')).toThrow(InvalidReportError);
  });
});
