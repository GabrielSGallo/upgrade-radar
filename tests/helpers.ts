import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { extractGameData } from '../src/core/game-data';
import { parseReport } from '../src/core/report';
import type { GameData, Upgrade, UpgradeReport } from '../src/core/types';
import type { KeyValueStore } from '../src/services/qe-client';

// Vitest runs from the project root.
const fixture = (name: string) => readFileSync(resolve('tests/fixtures', name), 'utf8');

export const BUNDLE_URL = 'https://questionablyepic.com/live/static/js/main.test123.js';

export function bundleFixture(): string {
  return fixture('qe-bundle.fixture.js');
}

export function weightsDialogFixture(): string {
  return fixture('weights-dialog.fixture.html');
}

export function reportPayload(): unknown {
  return JSON.parse(fixture('report.fixture.json'));
}

export function reportFixture(): UpgradeReport {
  return parseReport(reportPayload(), 'testreport01');
}

export function gameDataFixture(locale = 'en'): GameData {
  return extractGameData(bundleFixture(), BUNDLE_URL, locale);
}

let keySeq = 0;

export function makeUpgrade(overrides: Partial<Upgrade> = {}): Upgrade {
  keySeq++;
  return {
    key: `test:${keySeq}`,
    itemId: 1000 + keySeq,
    name: `Item ${keySeq}`,
    icon: 'inv_misc_questionmark',
    slot: 'Head',
    quality: 4,
    level: 300,
    percent: 1,
    raw: 100,
    content: 'Raid',
    dropType: 'drop',
    difficulty: 3,
    sourceName: 'Boss',
    instanceName: 'Raid',
    sourceKey: 'raid:1:1',
    ...overrides,
  };
}

/** In-memory `KeyValueStore` for tests. */
export function memoryStore(initial: Record<string, unknown> = {}): KeyValueStore & {
  data: Map<string, unknown>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (key: string) => Promise.resolve(data.get(key) ?? null),
    set: (key: string, value: unknown) => {
      data.set(key, structuredClone(value));
      return Promise.resolve();
    },
  };
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}
