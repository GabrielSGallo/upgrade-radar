import { test as base, chromium, type BrowserContext, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const EXTENSION_PATH = resolve('.output/chrome-mv3');
const fixture = (name: string) => readFileSync(resolve('tests/fixtures', name), 'utf8');

export const QE = 'https://questionablyepic.com';
export const BUNDLE_PATH = '/live/static/js/main.e2e.js';
export const REPORT_ID = 'testreport01';

const page = (scripts: string) => `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>QE Live (mock)</title></head>
  <body style="background:#1a1a1a;color:#fff;font-family:sans-serif">
    <div id="root"><h1>QE Live mock</h1></div>
    ${scripts}
  </body>
</html>`;

/** The bundle is a plain `<script>` tag, as most sites do. */
export const PLAIN_PAGE = page(`<script src="${BUNDLE_PATH}"></script>`);

/**
 * Like the real QE Live behind Cloudflare's Rocket Loader: the bundle is
 * loaded by another script, and its `<script>` tag is gone once it ran.
 */
export const ROCKET_LOADER_PAGE = page(`<script>
  const s = document.createElement('script');
  s.src = '${BUNDLE_PATH}';
  s.onload = () => s.remove();
  document.head.append(s);
</script>`);

/** The front page, with a button that opens the character dialog. */
export const CHARACTER_PAGE = page(`<button id="open">Open character</button>
<template id="dialog">${fixture('weights-dialog.fixture.html')}</template>
<script>
  document.getElementById('open').onclick = () =>
    document.body.append(document.getElementById('dialog').content.cloneNode(true));
</script>`);

export type ReportHandler = (route: Route, reportId: string) => Promise<void>;

/** Serves a fake QE Live. Tests can replace how reports are answered. */
export class QeMock {
  reportRequests = 0;
  bundleRequests = 0;
  /** HTML served for every QE Live page. */
  pageHtml = PLAIN_PAGE;

  /** Answers with the fixture report. */
  readonly serveReport = (route: Route) =>
    route.fulfill({ contentType: 'application/json', body: fixture('report.fixture.json') });

  private handler: ReportHandler = this.serveReport;

  onReport(handler: ReportHandler) {
    this.handler = handler;
  }

  async install(context: BrowserContext) {
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== QE) {
        // Icons and anything else external: never hit the network.
        await route.fulfill({ status: 204 });
        return;
      }
      if (url.pathname === '/api/getUpgradeReport.php') {
        this.reportRequests++;
        await this.handler(route, url.searchParams.get('reportID') ?? '');
        return;
      }
      if (url.pathname === BUNDLE_PATH) {
        this.bundleRequests++;
        await route.fulfill({
          contentType: 'text/javascript',
          body: fixture('qe-bundle.fixture.js'),
        });
        return;
      }
      await route.fulfill({ contentType: 'text/html', body: this.pageHtml });
    });
  }
}

export const test = base.extend<{ context: BrowserContext; qe: QeMock }>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      // Branded Chrome ignores --load-extension; Playwright's Chromium honours it.
      // E2E_CHANNEL lets you try another installed browser (e.g. msedge).
      channel: process.env.E2E_CHANNEL ?? 'chromium',
      locale: 'en-US',
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await use(context);
    await context.close();
  },
  // Automatic: every test runs against the mock, even if it doesn't use it.
  qe: [
    async ({ context }, use) => {
      const mock = new QeMock();
      await mock.install(context);
      await use(mock);
    },
    { auto: true },
  ],
});

export const expect = test.expect;
