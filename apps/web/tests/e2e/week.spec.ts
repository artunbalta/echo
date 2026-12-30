import { test, expect, type Page } from '@playwright/test';
import { rename } from 'node:fs/promises';
import { join, basename } from 'node:path';

// Collect across navigations. A reload must not hide errors on the planning screen.
const renderingIssues = new WeakMap<Page, string[]>();

test.afterEach(async ({ page }) => {
  expect(renderingIssues.get(page) ?? [], 'No duplicate React keys or uncaught page errors').toEqual([]);
});

test.beforeEach(async ({ page, baseURL }, info) => {
  const issues: string[] = [];
  renderingIssues.set(page, issues);
  page.on('pageerror', (error) => issues.push(error.message));
  page.on('console', (message) => {
    if (/two children with the same key|unique ["']key["'] prop/i.test(message.text())) issues.push(message.text());
  });
  const root = process.env.WEEK_E2E_TEMP;
  if (root && basename(root).startsWith('week-e2e-') && baseURL === 'http://127.0.0.1:' + process.env.WEEK_E2E_PORT) {
    // Previous browser has closed. Preserve its fixture for debugging.
    await rename(join(root, 'disposable.json'), join(root, 'previous-' + info.testId + '.json')).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
    return;
  }
  // Other Playwright projects may be attached to the owner's running dev server.
  // Keep those contexts in memory. The dedicated weekly project uses real disk.
  let profile: unknown = null;
  await page.route('**/api/dashboard?source=hesap', (route) => {
    const body = route.request().postDataJSON();
    if (body.op === 'yaz') profile = body.profile;
    return route.fulfill({ json: body.op === 'oku' ? { profile } : { ok: true } });
  });
});

// Wait for the actual persisted revision before testing reload, including
// when a visibility event schedules another write just after the first one.
async function persist(page: Page, click: () => Promise<void>, stage: 'plan' | 'extra' | 'review' | 'withdraw') {
  const written = page.waitForResponse((response) => {
    if (!response.url().endsWith('/api/dashboard?source=hesap') || !response.ok()) return false;
    const body = response.request().postDataJSON();
    if (body?.op !== 'yaz') return false;
    if (stage === 'extra') return body.profile.items.some((n: { extraFor?: string }) => !!n.extraFor);
    if (stage === 'withdraw') return body.profile.weekStudy?.mode === 'off';
    return body.profile.items.some((n: { decision?: { outcome?: object } }) =>
      stage === 'plan' ? !!n.decision : !!n.decision?.outcome,
    );
  });
  await Promise.all([written, click()]);
}

// A local development desk with a new browser context and an invented note.
// Never use a signed-in or remote account for this test.
for (const width of [390, 1280]) {
  test('weekly decision, saved hour and Sunday review at ' + width, async ({ page, baseURL, context }) => {
    test.skip(!baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname), 'Local development only');
    await context.addCookies([{ name: 'lang', value: 'tr', url: baseURL! }]);
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date(2027, 0, 4, 8));
    await page.goto('/dashboard#hafta');
    const week = page.locator('.weekDesk');
    await expect(week).toBeVisible({ timeout: 60000 });
    const text =
      'Deneyleri bitirmek için 15 saat gerekiyor. Bu hafta 23 saat boşum. Perşembe Doha’ya gitmeyi düşünüyorum. Seyahat 29 saat sürer. Gidersem 5 görüşme, Londra’da kalırsam 2 görüşme.';
    const input = week.locator('.weekInput');
    if (!(await input.locator('textarea').isVisible())) await input.locator('summary').click();
    await input.locator('textarea').fill(text);
    await input.getByRole('button').click();
    const paths = week.locator('.comparePaths button');
    await expect(paths.nth(0)).toContainText('9 sa');
    await expect(paths.nth(0)).toContainText('6 sa eksik');
    await expect(paths.nth(1)).toContainText('23 sa');
    await week.getByRole('button', { name: 'Alternatifi simüle et' }).click();
    await week.getByRole('button', { name: /Bir gün geç git/ }).click();
    await expect(paths.first()).toContainText('1 sa eksik');
    await week.getByRole('button', { name: /İlk karşılaştırmaya dön/ }).click();
    await week.getByRole('button', { name: 'Varsayımları düzelt' }).click();
    await week.getByLabel('Karar öncesi boş vaktin (sa)').fill('24');
    await expect(paths.nth(0)).toContainText('5 sa eksik');
    await week.getByLabel('Karar öncesi boş vaktin (sa)').fill('23');
    await week.getByLabel('Çalışma başlangıcı').fill('2027-01-06T09:00');
    expect(await week.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    await persist(page, () => week.getByRole('button', { name: 'Takvimime ekle' }).click(), 'plan');
    await expect(week).toContainText('Çalışma bloğu kaydedildi');
    await page.clock.setFixedTime(new Date(2027, 0, 10, 19));
    await page.reload();
    await expect(week).toContainText('Gerçekte hangi yolu seçtin');
    await week.getByRole('button', { name: 'Git · Doha', exact: true }).click();
    await week.locator('.weekRow').filter({ hasText: 'Zamanında bitirdin mi?' }).getByText('Hayır').click();
    await week.getByLabel('Gerçekleşen görüşme').fill('4');
    await persist(page, () => week.getByRole('button', { name: 'Sonucu kaydet' }).click(), 'review');
    await expect(week).toContainText('5 → 4');
    await page.reload();
    await expect(week).toContainText('Yetişmedi');
  });
}

for (const mode of ['forecast', 'offer'] as const) {
  test('weekly research · ' + mode + ' · enrol, decide, review and withdraw', async ({ page, baseURL, context }) => {
    test.skip(!baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname), 'Local development only');
    await context.addCookies([{ name: 'lang', value: 'tr', url: baseURL! }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(new Date(2027, 0, 4, 8));
    await page.goto('/dashboard#hafta');
    const week = page.locator('.weekDesk'),
      panel = week.locator('.labPanel');
    await expect(panel).toBeVisible({ timeout: 60000 });
    await panel.locator('summary').first().click();
    if (mode === 'offer') await panel.getByRole('button', { name: 'Önerileri sına' }).click();
    const join = panel.getByRole('button', { name: 'Yeni planlar için aç' });
    await expect(join).toBeDisabled();
    await panel.getByRole('checkbox').check();
    await join.click();
    const desc = week.locator('.weekInput');
    if (!(await desc.locator('textarea').isVisible())) await desc.locator('summary').click();
    await desc
      .locator('textarea')
      .fill(
        'Deneyleri bitirmek için 15 saat gerekiyor. Bu hafta 23 saat boşum. Perşembe Doha’ya gitmeyi düşünüyorum. Seyahat 29 saat sürer. Gidersem 5 görüşme, Londra’da kalırsam 2 görüşme.',
      );
    await desc.getByRole('button').click();
    const opt = week.getByRole('checkbox', { name: /Bu düşük riskli/ });
    await expect(opt).not.toBeChecked();
    await opt.check();
    const add = week.getByRole('button', { name: 'Takvimime ekle' });
    if (mode === 'forecast') {
      await expect(add).toBeDisabled();
      await week.getByPlaceholder('0–100').fill('65');
    }
    await persist(page, () => add.click(), 'plan');
    await expect(week).toContainText('Çalışma bloğu kaydedildi');
    if (mode === 'forecast') {
      await expect(week).toContainText('İlk sonuca kadar');
      await expect(week).not.toContainText('Senin tahminin');
    } else {
      const follow = week.locator('section.weekResearch').filter({ hasText: 'Bir çalışma bloğu daha?' });
      await persist(page, () => follow.getByRole('button').click(), 'extra');
      await expect(week).toContainText('İkinci blok eklendi');
    }
    await page.clock.setFixedTime(new Date(2027, 0, 10, 19));
    await page.reload();
    await week.getByRole('button', { name: 'Git · Doha', exact: true }).click();
    await week.locator('.weekRow').filter({ hasText: 'Zamanında bitirdin mi?' }).getByText('Hayır').click();
    await persist(page, () => week.getByRole('button', { name: 'Sonucu kaydet' }).click(), 'review');
    await expect(week).toContainText('Yetişmedi');
    await panel.locator('summary').first().click();
    if (mode === 'forecast') await expect(panel).toContainText('Brier');
    else await expect(panel).toContainText('Tüm atamalar');
    await panel.getByText('Katılımı ve veriyi yönet').click();
    await panel.getByRole('button', { name: 'Katılımı bitir' }).click();
    await persist(page, () => panel.getByRole('button', { name: 'Durdur ve deney verisini sil' }).click(), 'withdraw');
    await page.reload();
    await expect(panel).toContainText('Forenod’u kendi planlarında sına');
    await expect(week).toContainText('Yetişmedi');
  });
}
