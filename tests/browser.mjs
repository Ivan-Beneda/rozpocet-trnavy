// Optional Playwright regression tests. All assets come from the repository.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4183';
const root = new URL('../web/', import.meta.url);
let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.CHANNEL || 'msedge' });
});
after(async () => browser?.close());

for (const lang of ['sk', 'en']) {
  test(lang + ' · missing entries, CSV, keyboard navigation, genuine zeros and A4 print', async () => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice(1) || 'index.html';
      if (url.origin !== origin || !/^[A-Za-z0-9._-]+\.(html|js|css|json|woff2)$/.test(file))
        return route.abort();
      return route.fulfill({ path: fileURLToPath(new URL(file, root)) });
    });
    try {
      const open = async (filters = {}) => {
        await page.goto(origin + '/?' + new URLSearchParams({ lang, ...filters }));
        await page.locator('body[data-ready=true]').waitFor();
        await page.evaluate(() => document.fonts.ready);
      };
      const row = (key) => page.locator('.line:has([data-do="focus:' + key + '"])');
      const focused = () => page.locator('.bar:focus').getAttribute('data-do');
      const a4 = async () => {
        const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
        return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
      };
      await open();
      assert.equal(await a4(), 1);
      await page.locator('#compare').selectOption('2009');
      await page.locator('[data-do="group:programme"]').click();
      await page.locator('#sort').selectOption('diff');
      assert.equal(await page.locator('.line .category').first().getAttribute('data-do'), 'focus:transport');
      assert.equal(await row('none').locator('.now').textContent(), '—');
      assert.equal(await row('none').locator('.share').textContent(), '—');
      assert.equal(await row('none').locator('.share i').count(), 0);
      assert.equal(await row('none').locator('.delta').textContent(), '—');
      assert.equal(await row('internal').locator('.delta').textContent(), '—');
      assert.match(await row('internal').locator('.share').textContent(), /%/);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('[data-do="csv"]').click(),
      ]);
      const csv = (await readFile(await download.path(), 'utf8')).split('\r\n');
      assert.match(csv[1], lang === 'sk' ? /Doprava/ : /Transport/);
      const missing = csv.find((s) => /Bez označenia programu|No programme specified/.test(s));
      const columns = missing.slice(1, -1).split(lang === 'sk' ? '";"' : '","');
      assert.deepEqual(columns.slice(6, 11), ['', '2009', lang === 'sk' ? '30817285,98' : '30817285.98', '', '0']);

      await page.emulateMedia({ media: 'print' });
      assert.match(await page.locator('#rows caption').innerText(), /Pomlčka|A dash/);
      assert.equal(await row('none').isVisible(), true);
      assert.ok(await a4());
      await page.emulateMedia({ media: 'screen' });
      await page.setViewportSize({ width: 288, height: 760 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 288);
      await row('none').locator('button').click();
      await page.locator('.bar:enabled').first().focus();
      await page.keyboard.press('End');
      assert.equal(await focused(), 'year:2010');
      await page.keyboard.press('ArrowRight');
      assert.equal(await focused(), 'year:2011');
      assert.match(await page.locator('#hover').innerText(), /Bez položiek|No items/);
      await row('internal').locator('button').click();
      await page.locator('.bar:enabled').last().focus();
      await page.keyboard.press('Home');
      assert.equal(await focused(), 'year:2024');

      await open({ flow: 'P', year: 2015, compare: 2014 });
      await page.locator('#filter').fill('340');
      assert.match(await row('340').locator('.share').textContent(), /0[,.]0 %/);
      assert.match(await row('340').locator('.delta').textContent(), /0[,.]00/);
      const click = key => page.locator('[data-do="' + key + '"]').first().click();
      await click('basis:plan');
      assert.equal(await row('340').locator('td').last().innerText(), '—');
      assert.match(await row('340').locator('.delta').innerText(), /0[,.]00/);

      await page.emulateMedia({ media: null });
      await open();
      assert.match(await page.locator('.outturn strong').innerText(), /88[,.]1 %/);
      const rail = page.locator('#yearRail');
      const start = await rail.evaluate(node => node.scrollLeft);
      assert.ok(start > 0);
      assert.ok((await page.locator('.bar').first().boundingBox()).width >= 24);
      await click('shift:back');
      assert.ok(await rail.evaluate(node => node.scrollLeft) < start);
      await click('shift:next');
      await page.locator('[data-do="basis:plan"]').press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.do), 'basis:plan');
      assert.match(await row('04').locator('td').last().innerText(), /79[,.]1 %/);
      assert.equal(await a4(), 1);
      const [planFile] = await Promise.all([page.waitForEvent('download'), click('csv')]);
      const planCsv = (await readFile(await planFile.path(), 'utf8')).trim().split('\r\n');
      assert.equal(planCsv.length, 11);
      assert.match(planCsv[1], /-4962411[,.]41/);
      await click('focus:04');
      assert.ok(await page.locator('.detail dd').count());
      await page.reload();
      await page.locator('.execution .detail').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 288);
      await page.setViewportSize({ width: 1300, height: 900 });
      await click('flow:P');
      await page.locator('#sort').selectOption('diff');
      assert.equal(await page.locator('.line .category').first().getAttribute('data-do'), 'focus:120');
      assert.match(await row('120').locator('td').last().innerText(), /106[,.]8 %/);
      await page.locator('#year').selectOption('2026');
      assert.match(await page.locator('.execution caption').innerText(), /priebežne|to date/);
      await page.locator('#year').selectOption('2028');
      assert.equal(await page.locator('.basis, .outturn, .execution').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}
