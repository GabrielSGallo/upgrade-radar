import AxeBuilder from '@axe-core/playwright';
import {
  CHARACTER_PAGE,
  expect,
  QE,
  REPORT_ID,
  ROCKET_LOADER_PAGE,
  test,
  TOOL_PAGE,
} from './fixtures';

const REPORT_URL = `${QE}/live/upgradereport/${REPORT_ID}`;

test.describe('Upgrade Radar', () => {
  test('shows the ranked upgrades on a report page', async ({ context, qe }) => {
    const page = await context.newPage();
    await page.goto(REPORT_URL);

    const panel = page.getByRole('region', { name: 'Upgrade Radar' });
    const best = panel.getByTestId('best-upgrade');
    await expect(best).toContainText('Chausses of Unbound Rancor');
    await expect(best).toContainText('+2.04%');
    await expect(best).toContainText("Ula'tek · Venomous Abyss");
    await expect(panel.getByTestId('upgrade-row')).toHaveCount(4);
    expect(qe.reportRequests).toBe(1);
  });

  test('finds item data when the bundle tag is gone (Cloudflare Rocket Loader)', async ({
    context,
    qe,
  }) => {
    // Regression: on the real site the panel showed item ids instead of names.
    qe.pageHtml = ROCKET_LOADER_PAGE;
    const page = await context.newPage();
    await page.goto(REPORT_URL);
    const best = page.getByTestId('best-upgrade');
    await expect(best).toContainText('Chausses of Unbound Rancor');
    await expect(best).toContainText("Ula'tek · Venomous Abyss");
    await expect(page.getByRole('note')).toHaveCount(0);
  });

  test('stays out of pages that are not reports', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(`${QE}/live/upgradefinder`);
    await expect(page.getByRole('heading', { name: 'QE Live mock' })).toBeVisible();
    // Give the content script time to run before asserting absence.
    await page.waitForTimeout(1500);
    await expect(page.locator('#upgrade-radar-root')).toHaveCount(0);
  });

  test('appears after "Go!" without a page reload, and leaves with the report', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.goto(`${QE}/live/upgradefinder`);
    await page.evaluate((id) => {
      history.pushState({}, '', `/live/upgradereport/${id}`);
    }, REPORT_ID);
    await expect(page.getByTestId('best-upgrade')).toBeVisible();

    await page.evaluate(() => {
      history.pushState({}, '', '/live/upgradefinder');
    });
    await expect(page.locator('#upgrade-radar-root')).toHaveCount(0);
  });

  test('waits for a report that is still being saved', async ({ context, qe }) => {
    // QE Live saves a fresh report in the background, so the first reads miss.
    qe.onReport(async (route) => {
      if (qe.reportRequests < 3) {
        await route.fulfill({
          contentType: 'application/json',
          body: '{"status":"Report not found"}',
        });
      } else {
        await qe.serveReport(route);
      }
    });

    const page = await context.newPage();
    await page.goto(REPORT_URL);
    await expect(page.getByRole('status')).toHaveText('Reading your report…');
    await expect(page.getByTestId('best-upgrade')).toContainText('Chausses of Unbound Rancor');
    expect(qe.reportRequests).toBe(3);
  });

  test('shows an error and recovers with "Try again"', async ({ context, qe }) => {
    let fail = true;
    qe.onReport(async (route) => {
      if (fail) {
        await route.fulfill({ status: 404, body: '' });
      } else {
        await route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            results: [{ item: 271878, level: 344, percDiff: 3, dropLoc: 'Raid', dropType: 'drop' }],
          }),
        });
      }
    });

    const page = await context.newPage();
    await page.goto(REPORT_URL);
    const alert = page.getByRole('alert');
    await expect(alert).toContainText("Couldn't read this report.");

    fail = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('best-upgrade')).toContainText('+3.00%');
  });

  test('remembers filters and the minimized state across visits', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(REPORT_URL);
    await expect(page.getByTestId('best-upgrade')).toBeVisible();

    await page.getByRole('button', { name: 'Raid', exact: true }).click();
    await expect(page.getByTestId('best-upgrade')).toContainText('Altar Keeper’s Ring');
    await page.getByRole('button', { name: 'Minimize' }).click();
    await expect(page.getByRole('button', { name: 'Show Upgrade Radar' })).toContainText('+0.72%');

    await page.reload();
    const pill = page.getByRole('button', { name: 'Show Upgrade Radar' });
    await expect(pill).toContainText('+0.72%');
    await pill.click();
    await expect(page.getByRole('button', { name: 'Raid', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('reuses cached item data on the next visit', async ({ context, qe }) => {
    const page = await context.newPage();
    await page.goto(REPORT_URL);
    await expect(page.getByTestId('best-upgrade')).toBeVisible();
    const afterFirstVisit = qe.bundleRequests;

    await page.reload();
    await expect(page.getByTestId('best-upgrade')).toBeVisible();
    // The page itself loads the bundle once; the extension must not fetch it again.
    expect(qe.bundleRequests - afterFirstVisit).toBeLessThanOrEqual(1);
  });

  test('switches between English and Portuguese, and remembers it', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(REPORT_URL);
    const best = page.getByTestId('best-upgrade');
    await expect(best).toContainText('Best upgrade');
    await expect(best).toContainText('Chausses of Unbound Rancor');

    await page.getByRole('button', { name: /Português/ }).click();
    await expect(best).toContainText('Melhor upgrade');
    await expect(best).toContainText('Chausses do Rancor Liberto');
    await expect(best).toContainText('+2,04%');

    await page.reload();
    await expect(page.getByTestId('best-upgrade')).toContainText('Chausses do Rancor Liberto');
    await expect(page.getByRole('group', { name: 'Idioma' })).toBeVisible();
  });

  test('fills QE Live stat weights from a priority the user enters', async ({ context, qe }) => {
    qe.pageHtml = CHARACTER_PAGE;
    const page = await context.newPage();
    await page.goto(`${QE}/live/`);
    await expect(page.locator('#upgrade-radar-weights')).toHaveCount(0);
    await page.getByRole('button', { name: 'Open character' }).click();

    const helper = page.getByRole('region', { name: 'Weights from a stat priority' });
    for (const stat of ['Mastery', 'Haste', 'Crit', 'Versatility']) {
      await helper.getByRole('button', { name: stat }).click();
    }
    await expect(helper.getByRole('list')).toContainText('Haste 0.587 → 0.595');
    const before = await new AxeBuilder({ page }).include('#upgrade-radar-weights').analyze();
    expect(before.violations).toEqual([]);

    await helper.getByRole('button', { name: 'Fill in the fields' }).click();
    await expect(page.locator('#HasteInput')).toHaveValue('0.595');
    await expect(page.locator('#CriticalInput')).toHaveValue('0.587');
    await expect(page.locator('#LeechInput')).toHaveValue('0.22');
    await expect(helper.getByRole('status')).toContainText('press Save');
    const after = await new AxeBuilder({ page }).include('#upgrade-radar-weights').analyze();
    expect(after.violations).toEqual([]);
  });

  test('shows which stat weights QE Live is using for the selected content', async ({
    context,
    qe,
  }) => {
    qe.pageHtml = TOOL_PAGE;
    const page = await context.newPage();
    await page.goto(`${QE}/live/upgradefinder`);
    const raid = page.getByRole('region', { name: 'Weights in use for Raid' });
    await expect(raid).toContainText('Your weights');
    await expect(raid).toContainText('Haste 0.72');

    await page.locator('#content').click();
    const dungeon = page.getByRole('region', { name: 'Weights in use for Dungeon' });
    await expect(dungeon).toContainText('QE Live defaults');
    await expect(dungeon.getByRole('note')).toContainText('You changed the weights for Raid only');
    const results = await new AxeBuilder({ page })
      .include('#upgrade-radar-weights-in-use')
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('brings back stat weights lost in a reload with one click', async ({ context, qe }) => {
    qe.pageHtml = TOOL_PAGE;
    const page = await context.newPage();
    await page.goto(`${QE}/live/topgear`);
    const strip = page.getByRole('region', { name: 'Weights in use for Raid' });
    await expect(strip).toContainText('Your weights');

    await page.reload();
    await expect(strip).toContainText('QE Live defaults');
    await expect(strip.getByRole('note')).toContainText('Haste 0.72');
    const results = await new AxeBuilder({ page })
      .include('#upgrade-radar-weights-in-use')
      .analyze();
    expect(results.violations).toEqual([]);

    await strip.getByRole('button', { name: 'Use my weights' }).click();
    await expect(strip).toContainText('Your weights');
    await expect(strip.getByRole('list')).toContainText('Haste 0.72');
  });

  test('has no accessibility violations', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(REPORT_URL);
    await expect(page.getByTestId('best-upgrade')).toBeVisible();

    for (const tab of ['Top', 'By source', 'By slot']) {
      await page.getByRole('tab', { name: tab }).click();
      const results = await new AxeBuilder({ page }).include('#upgrade-radar-root').analyze();
      expect(results.violations, `axe violations on "${tab}"`).toEqual([]);
    }
  });
});
