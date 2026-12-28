import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dataset, normalize } from '../web/model.js';
import { scopes } from '../web/labels.js';
import { ledger, ledgerCsv, evidenceCsv, euro } from '../web/ledger.js';
import { checkProgrammes, reportSha, wholeEuros } from '../web/programmes.js';

const bytes = readFileSync(new URL('../web/budget.json', import.meta.url));
const db = dataset(JSON.parse(bytes));
const options = (fields = {}) =>
  normalize(db, { view: 'changes', group: 'programme', focus: 'transport', ...fields });
const book = (fields) => ledger(db, options(fields));

test('The aggregate and its source stay identified independently', () => {
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '9b23d4eaca12c4099e2b76e92958a227459611484036fe8ea2f249ad8051275d'
  );
  assert.equal(db.sha256, '6dc356b4a68a793167894e77b76a002a96755c9b191830a56d9652f4f487cc74');
  assert.equal(db.records, 84152);
  assert.equal(db.rows.length, 2860);
});

test('Each amount matches an independent integer sum in all 600 direction/scope/year/step cases', () => {
  let cases = 0;
  for (const year of db.years)
    for (const flow of ['P', 'V'])
      for (const scope of Object.keys(scopes)) {
        const raw = db.rows.filter((r) => r[0] === year && r[1] === flow && scope.includes(r[2]));
        const total = (index) => Number(raw.reduce((s, r) => s + BigInt(r[index]), 0n));
        for (const step of ['revision', 'execution', 'overall']) {
          const x = book({ year, flow, scope, step, focus: '' });
          cases++;
          assert.equal(x.rows.length, raw.length);
          assert.equal(x.count, total(9));
          assert.equal(x.partial, year === 2026);
          assert.equal(x.future, year > 2026);
          assert.equal(x.step, x.future ? 'revision' : step);
          if (!raw.length) {
            assert.equal(x.check, null);
            assert.equal(x.selected, null);
            continue;
          }
          assert.equal(x.totals.approved, total(6));
          assert.equal(x.totals.adjusted, total(7));
          assert.equal(x.totals.actual, x.future ? null : total(8));
          const [a, b] = { revision: [6, 7], execution: [7, 8], overall: [6, 8] }[x.step];
          const deltas = raw.map((r) => BigInt(r[b]) - BigInt(r[a]));
          assert.equal(x.higher, Number(deltas.filter((v) => v > 0n).reduce((a, b) => a + b, 0n)));
          assert.equal(x.lower, Number(deltas.filter((v) => v < 0n).reduce((a, b) => a + b, 0n)));
          assert.equal(x.higher + x.lower, total(b) - total(a));
          assert.equal(x.totals[x.step], total(b) - total(a));
          assert.equal(x.check, 0);
          assert.deepEqual(
            x.rows.map((r) => Math.abs(r[x.step])),
            deltas.map((v) => Math.abs(Number(v))).sort((a, b) => b - a)
          );
        }
      }
  assert.equal(cases, 600);
});

test('Every real category selects exactly its own rows across all twenty years', () => {
  let n = 0;
  for (const year of db.years)
    for (const flow of ['P', 'V']) {
      const raw = db.rows.filter((r) => r[0] === year && r[1] === flow);
      for (const [group, index] of Object.entries(
        flow === 'P' ? { economic: 4 } : { economic: 4, function: 3, programme: 5 }
      )) {
        const codes = new Set(raw.map((r) => r[index]));
        let count = 0;
        for (const focus of codes) {
          const x = book({ scope: 'BKF', year, flow, group, focus });
          const entries = raw.filter((r) => r[index] === focus);
          assert.equal(
            x.count,
            entries.reduce((a, r) => a + r[9], 0)
          );
          assert.equal(
            x.totals.revision,
            entries.reduce((a, r) => a + r[7] - r[6], 0)
          );
          assert.equal(x.match, undefined);
          count += x.rows.length;
          n++;
        }
        assert.equal(count, raw.length);
      }
    }
  assert.ok(n > 500);
});

test('Transport is below the revised amount and above the approved amount', () => {
  const x = book();
  assert.deepEqual(x.totals, {
    approved: 1170719800,
    adjusted: 1423552685,
    actual: 1263596300,
    revision: 252832885,
    execution: -159956385,
    overall: 92876500,
  });
  assert.deepEqual([x.count, x.rows.length, x.check], [174, 8, 0]);
  assert.equal(x.selected.code, 'V/K/04/710/transport');
  assert.equal(x.selected.execution, -155625545);
  assert.equal(x.selected.count, 76);
  assert.equal(x.match.page, 90);
  const revised = book({ step: 'revision' });
  assert.deepEqual([revised.higher, revised.lower], [281344083, -28511198]);
  const overall = book({ step: 'overall' });
  assert.deepEqual([overall.higher, overall.lower], [121679063, -28802563]);
  assert.equal(overall.selected.code, 'V/B/04/640/transport');
  assert.equal(overall.selected.overall, 63354281);
  assert.equal(book({ step: 'overall', part: x.selected.code }).selected.code, x.selected.code);
});

test('A missing category, an observed zero, partial data and a plan are distinct', () => {
  const none = book({ scope: 'F' });
  assert.deepEqual(
    [none.count, none.higher, none.totals.approved, none.selected, none.check],
    [0, null, null, null, null]
  );
  assert.equal(options({ scope: 'F' }).focus, 'transport');
  const zero = book({ flow: 'P', focus: '340', year: 2015 });
  assert.ok(zero.count > 0);
  assert.equal(zero.totals.actual, 0);
  assert.equal(zero.check, 0);
  assert.equal(book({ year: 2026 }).partial, true);
  const plan = book({ year: 2028, step: 'overall' });
  assert.ok(plan.count > 0);
  assert.equal(plan.step, 'revision');
  for (const r of [...plan.rows, plan.totals]) {
    assert.equal(r.actual, null);
    assert.equal(r.overall, null);
    assert.equal(r.execution, null);
  }
});

test('Display rounding follows sums, never the sum of rounded parts', () => {
  assert.deepEqual([null, 0, 49, 50, 149, -49, -50, -150].map(wholeEuros), [
    null,
    0,
    0,
    1,
    1,
    0,
    -1,
    -2,
  ]);
  const all = checkProgrammes(db, 'BK');
  assert.equal(all.length, 10);
  assert.deepEqual(
    all.map((r) => r.page),
    [90, 113, 132, 138, 161, 166, 184, 197, 215, 234]
  );
  assert.deepEqual(
    ['BK', 'B', 'K'].map((k) => checkProgrammes(db, k).filter((r) => r.match).length),
    [5, 5, 8]
  );
  const [transport, , waste] = all;
  assert.deepEqual(transport.difference, [0, 0, 0]);
  assert.deepEqual(waste.difference, [-7000, -41954, -41953]);
  assert.equal(waste.published[2], 6258261);
  assert.equal(
    ['B', 'K'].map((k) => checkProgrammes(db, k)[2].published[2]).reduce((a, b) => a + b),
    6258262
  );
  assert.match(waste.url, /#page=132$/);
  assert.equal(all[8].difference[2], -32338720);
  assert.deepEqual(checkProgrammes(db, 'BKF'), []);
  assert.deepEqual(checkProgrammes(db, 'F'), []);
  assert.equal(book({ year: 2024 }).match, undefined);
  assert.equal(book({ scope: 'BKF' }).match, undefined);
  const absent = checkProgrammes({ ...db, rows: db.rows.filter((r) => r[5] !== 'waste') }, 'BK')[2];
  assert.deepEqual(absent.difference, [null, null, null]);
  assert.equal(absent.match, false);
});

test('SK and EN CSVs expose cents, signs, source identity, counts and missing cells', () => {
  assert.equal(euro(-1), '-0,01');
  assert.equal(euro(null, false), '');
  for (const sk of [true, false]) {
    const s = options();
    const { head, lines } = ledgerCsv(db, s, book(), sk);
    assert.equal(head.length, 22);
    assert.equal(lines.length, 8);
    assert.equal(lines[0][3], 'V/K/04/710/transport');
    assert.equal(lines[0][11], sk ? '5562712,55' : '5562712.55');
    assert.equal(lines[0][16], sk ? '-1556255,45' : '-1556255.45');
    assert.ok(
      lines.every(
        (row) =>
          row[19] === db.sha256 &&
          row[20].includes('CC BY 4.0') &&
          row[21].endsWith('#page=90') &&
          row.length === head.length
      )
    );
    assert.equal(
      lines.reduce((sum, row) => sum + Number(row[16].replace(/[,.]/, '')), 0),
      -159956385
    );
    const p = options({ year: 2028 });
    for (const row of ledgerCsv(db, p, ledger(db, p), sk).lines) {
      assert.deepEqual([row[11], row[13], row[14], row[21]], ['', '', '', '']);
      assert.equal(row[15], 'revision');
    }
    const report = evidenceCsv(db, 'BK', sk);
    assert.equal(report.lines.length, 30);
    assert.equal(report.lines[8][7], -41953);
    assert.ok(
      report.lines.every(
        (row) =>
          row.length === report.head.length &&
          row[10] === reportSha &&
          row[12] === db.sha256 &&
          row[9].endsWith('#page=' + row[8])
      )
    );
  }
});

test('A query cannot pin an unknown or out-of-scope group or inject an action', () => {
  const row = 'V/K/04/710/transport';
  assert.equal(options({ part: row }).part, row);
  for (const values of [
    { part: '"><img src=x>' },
    { part: row, scope: 'B' },
    { part: row, focus: 'waste' },
    { part: row, flow: 'P' },
    { part: 'V/K/05/710/transport', year: 2009 },
  ]) {
    assert.equal(options(values).part, undefined);
  }
  assert.equal(options({ step: '__proto__' }).step, 'execution');
  assert.equal(options({ view: 'constructor', step: 'overall' }).step, undefined);
  assert.equal(options({ step: 'toString' }).step, 'execution');
  assert.equal(options({ flow: 'P', focus: 'transport' }).focus, '');
});

test('Reject duplicate aggregate keys, unexpected field types and unsafe arithmetic', () => {
  assert.throws(() => dataset({ ...db, sha256: 'bad' }), /snapshot/);
  assert.throws(() => dataset({ ...db, rows: [...db.rows, db.rows[0]] }), /repeated/);
  for (const [index, value] of [
    [4, Number(db.rows[0][4])],
    [6, 2 ** 52],
    [8, 1.05],
    [9, 0],
  ]) {
    const bad = structuredClone(db);
    bad.rows[0][index] = value;
    assert.throws(() => dataset(bad));
  }
});
