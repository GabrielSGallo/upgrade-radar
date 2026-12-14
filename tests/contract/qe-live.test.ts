import { beforeAll, describe, expect, it } from 'vitest';
import { extractGameData } from '../../src/core/game-data';
import { buildUpgrades, rankUpgrades, DEFAULT_RANK_OPTIONS } from '../../src/core/ranking';
import type { GameData } from '../../src/core/types';
import { fetchReport, QE_ORIGIN } from '../../src/services/qe-client';

const USER_AGENT = 'upgrade-radar-contract-test (+https://github.com)';

async function getText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  expect(response.ok, `GET ${url} → ${response.status}`).toBe(true);
  return response.text();
}

describe('QE Live contract', () => {
  let data: GameData;

  beforeAll(async () => {
    const html = await getText(`${QE_ORIGIN}/live/upgradefinder`);
    const src = /<script[^>]+src="([^"]*\/static\/js\/main\.[^"]+\.js)"/.exec(html)?.[1];
    expect(src, 'main bundle <script> on the Upgrade Finder page').toBeDefined();
    const bundleUrl = new URL(src ?? '', QE_ORIGIN).href;
    data = extractGameData(await getText(bundleUrl), bundleUrl, 'br');
  });

  it('ships an item database with names, slots and sources', () => {
    const items = Object.values(data.items);
    expect(items.length).toBeGreaterThan(5000);
    const withSlot = items.filter((i) => i.slot).length;
    const withSource = items.filter((i) => i.instanceId !== null).length;
    expect(withSlot / items.length).toBeGreaterThan(0.9);
    // Many legacy items have no source; current content always does.
    expect(withSource).toBeGreaterThan(1000);
  });

  it('ships raid boss names', () => {
    const raids = Object.values(data.raids);
    expect(raids.length).toBeGreaterThan(3);
    for (const raid of raids) {
      expect(raid.name).not.toBe('');
      expect(Object.keys(raid.bosses).length).toBeGreaterThan(0);
    }
  });

  it('ships Mythic+ dungeon names', () => {
    expect(Object.keys(data.dungeons).length).toBeGreaterThanOrEqual(4);
  });

  it('ships Portuguese item names', () => {
    expect(Object.keys(data.itemNames).length).toBeGreaterThan(1000);
  });

  // Reports expire, so the id comes from the environment when available.
  const reportId = process.env.QE_REPORT_ID;
  it.runIf(reportId)('serves reports whose items are all in the item database', async () => {
    const report = await fetchReport(reportId ?? '', { retryDelays: [] });
    expect(report.results.length).toBeGreaterThan(0);
    const missing = report.results.filter((r) => !data.items[r.item]);
    expect(missing).toEqual([]);

    const ranked = rankUpgrades(buildUpgrades(report, data), DEFAULT_RANK_OPTIONS);
    const unnamed = ranked.filter(
      (u) => (u.content === 'Raid' || u.content === 'Dungeon') && !u.sourceName,
    );
    expect(unnamed).toEqual([]);
  });
});
