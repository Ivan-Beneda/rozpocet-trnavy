import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execution, variance, dataset, normalize, breakdown, compareChange, series, records, reconcile, pct } from '../web/model.js';
import { groups, metrics, scopes } from '../web/labels.js';
const db = dataset(JSON.parse(readFileSync(new URL('../web/budget.json', import.meta.url))));
const options = (attrs) => normalize(db, attrs);
test('Default compares closed years with financing excluded', () => {
  const s = options({});
  assert.deepEqual(s, {
    year: 2025,
    flow: 'V',
    group: 'function',
    scope: 'BK',
    metric: 'actual',
    compare: 2024,
    focus: '',
  });
  assert.equal(series(db, s).find((r) => r.year === 2025).value, 7_317_196_278);
  assert.equal(series(db, s).find((r) => r.year === 2025).count, 2373);
});
test('Historic totals reconcile for every scope, measure and grouping', () => {
  for (const flow of ['V', 'P'])
    for (const scope of Object.keys(scopes))
      for (const metric of Object.keys(metrics))
        for (const group of Object.keys(groups)) {
          const base = options({ flow, scope, metric, group });
          const history = series(db, base);
          for (const point of history) {
            if (point.value === null) continue;
            const s = options({ ...base, year: point.year, compare: 0 });
            const rows = breakdown(db, s);
            for (const row of rows) {
              assert.equal(row.diff, row.count && row.former ? row.value - row.prev : null);
              assert.equal(row.share, row.count ? pct(row.value, point.value) : null);
            }
            assert.equal(
              rows.reduce((sum, r) => sum + r.value, 0),
              point.value
            );
            assert.equal(
              rows.reduce((sum, r) => sum + r.count, 0),
              point.count
            );
            assert.ok(
              point.value === 0 || Math.abs(rows.reduce((sum, r) => sum + r.share, 0) - 100) < 1e-8
            );
          }
        }
});
test('Change order leaves unsupported comparisons after real changes and a recorded zero', () => {
  const s = options({ year: 2025, compare: 2009, group: 'programme' });
  const rows = breakdown(db, s).sort(compareChange);
  const old = rows.find((r) => r.code === 'none');
  const recent = rows.find((r) => r.code === 'internal');
  assert.equal(old.count, 0);
  assert.equal(old.prev, 3_081_728_598);
  assert.equal(old.share, null);
  assert.equal(old.diff, null);
  assert.equal(recent.former, 0);
  assert.ok(recent.share > 0);
  assert.equal(recent.diff, null);
  assert.equal(rows[0].code, 'transport');
  assert.equal(rows[0].diff, 1_249_288_894);
  const revenue = options({ flow: 'P', year: 2015, compare: 2014 });
  const zero = breakdown(db, revenue).find((r) => r.code === '340');
  assert.ok(zero.count > 0 && zero.former > 0);
  assert.equal(zero.value, 0);
  assert.equal(zero.share, 0);
  assert.equal(zero.diff, 0);
  const order = [old, zero, { diff: -6 }, recent, { diff: 5 }].sort(compareChange);
  assert.deepEqual(order.map((r) => r.diff), [-6, 5, 0, null, null]);
});
test('Separate scope filters are additive and all years retain their source counts', () => {
  const a = (s) => series(db, options({ scope: s, metric: 'adjusted' }));
  const b = a('B'),
    k = a('K'),
    f = a('F');
  for (const [i, row] of a('BKF').entries()) {
    assert.equal(row.value, b[i].value + k[i].value + f[i].value);
    assert.equal(row.count, b[i].count + k[i].count + f[i].count);
  }
});
test('Income and invalid queries cannot select a nonexistent expense category', () => {
  const s = options({
    flow: 'P',
    year: '2009',
    compare: '2009',
    group: 'programme',
    focus: 'youth',
    scope: '__proto__',
    metric: '<script>',
  });
  assert.equal(s.group, 'economic');
  assert.equal(s.compare, 2010);
  assert.equal(s.focus, '');
  assert.equal(s.scope, 'BK');
  assert.equal(options({ flow: 'constructor' }).flow, 'V');
  assert.equal(options({ focus: 'constructor' }).focus, '');
  assert.equal(options({ year: '-1' }).year, 2025);
});
test('Future periods have no observed data, and comparison never divides by zero', () => {
  assert.equal(pct(1, 0), null);
  const s = options({ year: 2028, metric: 'actual' });
  assert.equal(s.metric, 'adjusted');
  assert.ok(series(db, s).at(-1).value > 0);
  const h = series(db, options({ metric: 'actual' }));
  assert.ok(h.at(-3).partial);
  assert.equal(h.at(-2).value, null);
  assert.equal(h.at(-1).actual, null);
  assert.equal(options({ year: 2023, compare: 2027, metric: 'actual' }).compare, 2022);
});
test('Drilling into transport preserves the exact selected value', () => {
  const s = options({ group: 'programme', focus: 'transport' });
  assert.ok(records(db, s).length);
  assert.ok(records(db, s).every((row) => row[5] === 'transport'));
  const parts = breakdown(db, s, 'economic').reduce((n, r) => n + r.value, 0);
  const match = breakdown(db, { ...s, focus: '' }).find((r) => r.code === 'transport');
  assert.equal(parts, match.value);
  assert.ok(parts > 0);
});
test('The independent report comparison keeps its discrepancy visible', () => {
  const checks = reconcile(db);
  assert.deepEqual(
    checks.map((r) => r.difference),
    [0, 0, -4846707, 0]
  );
  assert.equal(checks[2].other + checks[2].city, 8_678_544_972);
});
test('Bad aggregate and drifted codes fail before charts are rendered', () => {
  for (const attr of [{ rows: [] }, { records: 1 }, { asOf: 'bad' }])
    assert.throws(() => dataset({ ...db, ...attr }));
  const bad = structuredClone(db);
  bad.rows[0][4] = 'unknown';
  assert.throws(() => dataset(bad));
});

test('execution totals use one year, exact cents and only a positive denominator', () => {
  for (const year of db.years) {
    for (const flow of ['V', 'P']) {
      for (const scope of Object.keys(scopes)) {
        for (const group of Object.keys(groups)) {
          const s = options({ flow, scope, group, year, basis: 'plan' });
          const point = series(db, s).find(r => r.year === year);
          const parts = execution(db, s);
          if (year > db.current) {
            assert.equal(s.basis, undefined);
            assert.deepEqual(parts, []);
            assert.deepEqual(variance(point), { diff: null, completion: null });
            continue;
          }
          assert.equal(s.basis, 'plan');
          for (const k of ['adjusted', 'actual', 'count']) {
            assert.equal(parts.reduce((v, r) => v + r[k], 0), point[k]);
          }
          assert.equal(parts.reduce((v, r) => v + r.diff, 0), point.actual - point.adjusted);
          for (const part of parts) {
            assert.equal(part.completion, pct(part.actual, part.adjusted));
          }
        }
      }
    }
  }
  assert.deepEqual(variance({ adjusted: 0, actual: 102 }), { diff: 102, completion: null });
  assert.deepEqual(variance({ adjusted: 10, actual: 0 }), { diff: -10, completion: 0 });
  assert.deepEqual(variance({ adjusted: 10, actual: 13 }), { diff: 3, completion: 130 });
  assert.deepEqual(variance({ missing: true, adjusted: 0, actual: 0 }), { diff: null, completion: null });
  assert.equal(options({ basis: 'plan', metric: 'approved' }).basis, undefined);
});
test('drilling from a budget deviation to its sources preserves the signed difference', () => {
  for (const [flow, group, mode] of [['V','function','economic'],['V','programme','economic'],
    ['V','economic','function'],['P','economic','scope']]) {
    const s = options({ flow, group, basis: 'plan' });
    for (const row of execution(db, s)) {
      const details = execution(db, { ...s, focus: row.code }, mode);
      assert.equal(details.reduce((sum, item) => sum + item.diff, 0), row.diff);
    }
  }
});
