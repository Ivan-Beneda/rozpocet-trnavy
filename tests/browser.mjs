// Optional Playwright regression tests. All assets come from the repository.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
// Run from the checkout by default, or serve the exact nested release on loopback.
const remote = process.env.QA_BASE;
if (remote && !/^http:\/\/127\.0\.0\.1:\d+\/play\/rozpocet-trnavy\/$/.test(remote))
  throw new Error('QA_BASE must be a loopback release');
const origin = remote ? remote.slice(0, -1) : 'http://127.0.0.1:4183';
const root = new URL('../web/', import.meta.url);

async function localFiles(page) {
  page.setDefaultTimeout(7500);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (!url.href.startsWith(origin + '/')) return route.abort();
    const file = url.pathname.slice(new URL(origin + '/').pathname.length) || 'index.html';
    if (!/^[A-Za-z0-9._-]+\.(html|js|css|json|woff2)$/.test(file)) return route.abort();
    if (remote) return route.continue();
    return route.fulfill({ path: fileURLToPath(new URL(file, root)) });
  });
}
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
    await localFiles(page);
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


async function changes(lang, run, width = 1440) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 780 : 960 },
    hasTouch: width < 600,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Exercise the share fallback without touching the workstation clipboard.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  );
  await localFiles(page);
  const open = async (filters = {}) => {
    await page.goto(
      origin +
        '/?' +
        new URLSearchParams({
          lang,
          view: 'changes',
          year: 2025,
          group: 'programme',
          focus: 'transport',
          ...filters,
        })
    );
    await page.locator('body[data-ready=true]').waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const button = (k) => page.locator('[data-do="' + k + '"]:visible').first();
  const press = (k) => button(k).press('Enter');
  const choose = (id, val) => page.locator('#' + id).selectOption(String(val));
  const query = (k) => new URL(page.url()).searchParams.get(k);
  const csv = async (k) => {
    const [download] = await Promise.all([page.waitForEvent('download'), press(k)]);
    const file = await readFile(await download.path(), 'utf8');
    assert.equal(file.charCodeAt(0), 0xfeff);
    const rows = file
      .trim()
      .split('\r\n')
      .map((row) => row.slice(1, -1).split(lang === 'sk' ? '";"' : '","'));
    assert.ok(rows.every((r) => r.length === rows[0].length));
    return rows;
  };
  const pages = async () => {
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  };
  try {
    await open();
    await run({ page, open, button, press, choose, query, csv, pages });
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

for (const lang of ['sk', 'en']) {
  test(
    lang + ' · signed transport changes, selected evidence, share, all groups and printable sums',
    () =>
      changes(lang, async ({ page, press, button, query, csv, pages }) => {
        assert.equal(await page.locator('html').getAttribute('lang'), lang);
        assert.match(await page.locator('#ledger-heading').innerText(), /2025/);
        assert.deepEqual(await page.locator('.entry-count b').allTextContents(), ['174', '8']);
        const key = async () => page.locator('.group-id').innerText();
        assert.match(await key(), /V\/K\/04\/710\/transport/);
        assert.equal(await page.locator('.drivers .driver').count(), 8);
        assert.match(await page.locator('.programme-ref a').getAttribute('href'), /#page=90$/);
        const main = await csv('lines-csv');
        assert.equal(main.length, 9);
        assert.equal(main[1].length, 22);
        assert.equal(main[1][8], '76');
        assert.equal(
          main.slice(1).reduce((a, r) => a + Number(r[16].replace(/[,.]/, '')), 0),
          -159956385
        );
        assert.equal(await pages(), 1);
        await press('step:revision');
        assert.equal(query('step'), 'revision');
        assert.equal(
          await page.evaluate(() => document.activeElement?.dataset.do),
          'step:revision'
        );
        assert.match(
          await page.locator('.driver[aria-pressed=true] .driver-value').innerText(),
          /^\+/
        );
        await press('step:overall');
        assert.match(await key(), /V\/B\/04\/640\/transport/);
        const pinned = 'V/B/04/630/transport';
        await press('part:' + pinned);
        assert.equal(query('part'), pinned);
        assert.ok((await key()).includes(pinned));
        assert.match(await page.locator('#reading').textContent(), /630/);
        await press('share');
        const url = await page.locator('#url').inputValue();
        assert.equal(url, page.url());
        await page.keyboard.press('Escape');
        await page.goto(url);
        await page.locator('#evidence').waitFor();
        assert.ok((await key()).includes(pinned));
        assert.equal(await button('step:overall').getAttribute('aria-pressed'), 'true');
        await press('trend-part');
        assert.equal(query('focus'), 'transport');
        assert.equal(query('view'), null);
        assert.equal(await page.locator('.bar:focus').getAttribute('data-do'), 'year:2025');
        await press('detail-ledger');
        assert.equal(query('focus'), 'transport');
        await page.locator('#categories summary').press('Enter');
        await button('bucket:waste').press('Escape');
        assert.equal(await page.locator('#categories[open]').count(), 0);
        assert.equal(await page.locator('#categories summary:focus').count(), 1);
        await page.keyboard.press('Space');
        await press('bucket:');
        assert.equal(query('focus'), null);
        assert.equal(await page.locator('.paper-only tbody tr:not(.paper-total)').count(), 105);
        assert.equal((await csv('lines-csv')).length, 106);
        await press('sheet:next');
        assert.match(await page.locator('.ledger-pages').innerText(), /9–16 \/ 105/);
        assert.equal(await page.locator('#drivers-heading:focus').count(), 1);
        assert.ok((await pages()) >= 2);
        await press('sheet:prev');
        assert.equal(await button('sheet:prev').isDisabled(), true);
      })
  );

  test(lang + ' · whole-euro report matching, source pages and document to expense groups', () =>
    changes(lang, async ({ page, press, button, query, csv, choose }) => {
      await press('documents');
      assert.equal(await page.locator('dialog[open] .programme-table tbody tr').count(), 10);
      assert.equal(await page.locator('.programme-table .different').count(), 5);
      assert.match(await page.locator('.report-status strong').innerText(), /5 \/ 10/);
      const pages = await page
        .locator('.programme-table a')
        .evaluateAll((nodes) => nodes.map((a) => [a.hostname, a.hash]));
      assert.deepEqual(
        pages,
        [90, 113, 132, 138, 161, 166, 184, 197, 215, 234].map((n) => [
          'www.trnava.sk',
          '#page=' + n,
        ])
      );
      assert.ok(await button('print').isVisible());
      await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
      assert.equal(await page.locator('#report-paper tbody tr').count(), 10);
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      assert.equal(await page.locator('#report-paper').count(), 0);
      const data = await csv('report-csv');
      assert.equal(data.length, 31);
      assert.deepEqual(data[9].slice(5, 9), ['6216308', '6258261', '-41953', '132']);
      await choose('report-scope', 'K');
      assert.match(await page.locator('.report-status strong').innerText(), /8 \/ 10/);
      await press('report-metric:approved');
      assert.equal(await page.locator('.programme-table .different').count(), 0);
      assert.equal(
        await page.evaluate(() => document.activeElement.dataset.do),
        'report-metric:approved'
      );
      await choose('report-scope', 'BK');
      await press('report-metric:adjusted');
      await press('inspect:waste');
      assert.equal(await page.locator('dialog[open]').count(), 0);
      assert.equal(query('focus'), 'waste');
      assert.equal(query('step'), 'revision');
      assert.equal(await page.locator('button.driver').count(), 6);
      assert.match(
        await page.locator('.programme-ref').innerText(),
        /Sumy sa líšia|Figures differ/
      );
      assert.match(await page.locator('.programme-ref a').getAttribute('href'), /#page=132$/);
      await choose('scope', 'F');
      assert.equal(query('focus'), 'waste');
      assert.equal(await page.locator('.no-groups').count(), 1);
      assert.equal(await button('lines-csv').isDisabled(), true);
      assert.equal(
        await page.locator('.amount-ledger,.driver,.evidence,.programme-ref').count(),
        0
      );
      await press('bucket:');
      assert.ok(await page.locator('.driver').count());
      assert.equal(query('focus'), null);
    })
  );

  for (const width of [1280, 320]) {
    test(lang + ' · tagged programme PDF, repeated print and cancelled preview at ' + width, () =>
      changes(
        lang,
        async ({ page, button }) => {
          const touch = width === 320;
          const launcher = button('documents');
          if (touch) await launcher.tap();
          else await launcher.press('Enter');
          const dialog = page.locator('dialog[open]');
          const print = dialog.locator('[data-do="print"]');
          await print.focus();
          const restored = async () => {
            assert.equal(await dialog.locator('[data-do="print"]:focus').count(), 1);
            assert.equal(await page.locator('#report-paper').count(), 0);
            assert.equal(await dialog.locator('.programme-table tbody tr').count(), 10);
          };
          // Reproduce preview cancellation without opening an OS picker.
          await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
          await page.emulateMedia({ media: 'print' });
          assert.equal(await page.getByRole('columnheader').count(), 6);
          assert.equal(await page.getByRole('rowheader').count(), 10);
          await page.emulateMedia({ media: null });
          await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
          await restored();
          for (let n = 0; n < 2; n++) {
            const pdf = await page.pdf({
              format: 'A4',
              landscape: true,
              preferCSSPageSize: true,
              tagged: true,
            });
            const raw = pdf.toString('latin1');
            assert.match(raw, /\/StructTreeRoot\b/);
            assert.match(raw, /\/MarkInfo\b/);
            assert.equal(raw.match(/\/Type\s*\/Page\b/g)?.length, 1);
            assert.equal(raw.match(/\/S\s*\/Table\b/g)?.length, 1);
            assert.equal(raw.match(/\/S\s*\/TH\b/g)?.length, 16);
            assert.equal(raw.match(/\/S\s*\/TD\b/g)?.length, 50);
            assert.equal(raw.match(/\/Subtype\s*\/Link\b/g)?.length, 10);
            await restored();
          }
          if (touch) await dialog.locator('.dismiss').tap();
          else await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'detached' });
          assert.equal(await page.locator('[data-do="documents"]:focus').count(), 1);
        },
        width
      )
    );
  }

  test(lang + ' · touch navigation, financial scope, observed zero, partial and future', () =>
    changes(
      lang,
      async ({ page, open, button, choose, query, csv }) => {
        const tap = (k) => button(k).tap();
        for (const width of [288, 320, 390, 540, 768, 900]) {
          await page.setViewportSize({ width, height: 780 });
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          await tap('step:overall');
          await tap('part:V/B/04/630/transport');
          assert.equal(await page.locator('#evidence:focus').count(), 1);
          await tap('back-parts');
          assert.equal(await page.locator('.driver:focus').count(), 1);
          await tap('documents');
          await page.locator('#programme-report').waitFor();
          assert.ok(
            await page
              .locator('dialog')
              .evaluate(
                (n) =>
                  n.scrollWidth <= n.clientWidth + 1 &&
                  n.getBoundingClientRect().width <= innerWidth
              )
          );
          await tap('inspect:transport');
        }
        await page.setViewportSize({ width: 320, height: 680 });
        await choose('scope', 'BKF');
        assert.equal(await page.locator('.programme-ref').count(), 0);
        await tap('flow:P');
        assert.equal(query('group'), 'economic');
        await choose('year', 2015);
        await page.locator('#categories summary').tap();
        await tap('bucket:340');
        assert.match(await page.locator('.amount-slot strong').last().innerText(), /0[,.]00/);
        assert.equal(await page.locator('.no-groups').count(), 0);
        await open({ year: 2026 });
        assert.match(await page.locator('.ledger-alert').innerText(), /Priebežné|Partial/);
        await choose('year', 2028);
        assert.equal(query('step'), 'revision');
        for (const name of ['overall', 'execution'])
          assert.equal(await button('step:' + name).isDisabled(), true);
        assert.equal(await page.locator('.amount-slot strong').last().innerText(), '—');
        const data = await csv('lines-csv');
        assert.ok(data.length > 1);
        assert.ok(
          data
            .slice(1)
            .every(
              (row) => row[11] === '' && row[13] === '' && row[14] === '' && row[15] === 'revision'
            )
        );
      },
      390
    )
  );

  test(lang + ' · unknown query is discarded, failed snapshot offers local retry', () =>
    changes(lang, async ({ page, open, press, query }) => {
      await open({ part: '<bad>', focus: '__proto__', step: 'constructor', private: 'discard-me' });
      await press('step:revision');
      for (const name of ['part', 'focus', 'private']) assert.equal(query(name), null);
      await page.route('**/budget.json', (r) => r.fulfill({ status: 503, body: 'Unavailable' }), {
        times: 1,
      });
      await page.reload();
      await page.locator('[data-do=retry]').waitFor();
      assert.equal(await page.locator('button.driver').count(), 0);
      await press('retry');
      await page.locator('.driver').first().waitFor();
      assert.equal(await page.locator('.ledger').count(), 1);
    })
  );
}
