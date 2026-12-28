import { records, rowCode, steps } from './model.js';
import { source, flows, scopes, groups } from './labels.js';
import { checkProgrammes, reportSha } from './programmes.js';

const project = (row, future) => {
  const [, flow, scope, division, economic, programme, approved, adjusted, seen, count] = row;
  const actual = future ? null : seen;
  return {
    code: rowCode(row),
    flow,
    scope,
    division,
    economic,
    programme,
    count,
    approved,
    adjusted,
    actual,
    revision: adjusted - approved,
    execution: future ? null : seen - adjusted,
    overall: future ? null : seen - approved,
  };
};
const sum = (list, field) => list.reduce((n, r) => n + r[field], 0);
const missing = {
  approved: null,
  adjusted: null,
  actual: null,
  revision: null,
  execution: null,
  overall: null,
};

export function ledger(data, state) {
  const future = state.year > data.current;
  const step = future ? 'revision' : Object.hasOwn(steps, state.step) ? state.step : 'execution';
  const [first, second] = steps[step];
  const lines = records(data, state)
    .filter((r) => r[0] === state.year)
    .map((row) => project(row, future));
  const count = sum(lines, 'count');
  const rows = lines.sort(
    (a, b) => Math.abs(b[step]) - Math.abs(a[step]) || a.code.localeCompare(b.code, 'en')
  );
  const selected = rows.find((row) => row.code === state.part) ?? rows[0] ?? null;
  const context = {
    future,
    partial: state.year === data.current,
    rows,
    count,
    step,
    first,
    second,
    selected,
  };
  if (!rows.length)
    return { ...context, totals: { ...missing }, higher: null, lower: null, check: null };
  const totals = {};
  for (const k of Object.keys(missing))
    totals[k] = future && ['actual', 'execution', 'overall'].includes(k) ? null : sum(rows, k);
  const higher = sum(
    rows.filter((r) => r[step] > 0),
    step
  );
  const lower = sum(
    rows.filter((r) => r[step] < 0),
    step
  );
  const check = totals[second] - (totals[first] + higher + lower);
  if (
    check !== 0 ||
    totals.revision !== totals.adjusted - totals.approved ||
    (!future &&
      (totals.execution !== totals.actual - totals.adjusted ||
        totals.overall !== totals.revision + totals.execution))
  )
    throw Error('reconciliation');
  const match =
    state.year === 2025 && state.flow === 'V' && state.group === 'programme' && state.focus
      ? checkProgrammes(data, state.scope).find((p) => p.key === state.focus)
      : undefined;
  return { ...context, totals, higher, lower, check, match };
}

export const euro = (n, sk = true) => {
  if (n === null) return '';
  const whole = Math.trunc(Math.abs(n) / 100);
  return (n < 0 ? '-' : '') + whole + (sk ? ',' : '.') + String(Math.abs(n) % 100).padStart(2, '0');
};
const disclosure = (sk) =>
  sk
    ? 'Mesto Trnava · Programový rozpočet · CC BY 4.0 · spracované údaje · ' + source
    : 'City of Trnava · Programme budget · CC BY 4.0 · adapted · ' + source;

export function ledgerCsv(db, state, result, sk) {
  const head = sk
    ? [
        'Rok',
        'Smer',
        'Rozsah výberu',
        'Kľúč skupiny',
        'Druh rozpočtu',
        'Funkčná oblasť',
        'Ekonomická podskupina',
        'Program',
        'Zdrojové riadky',
        'Schválené EUR',
        'Upravené EUR',
        'Skutočnosť EUR',
        'Úprava EUR',
        'Skutočnosť mínus upravené EUR',
        'Skutočnosť mínus schválené EUR',
        'Krok',
        'Rozdiel kroku EUR',
        'Obdobie',
        'Snímka',
        'SHA-256 vstupu',
        'Zdroj',
        'Strana správy k programu',
      ]
    : [
        'Year',
        'Direction',
        'Selection scope',
        'Group key',
        'Budget type',
        'Function',
        'Economic group',
        'Programme',
        'Source entries',
        'Approved EUR',
        'Revised EUR',
        'Actual EUR',
        'Revision EUR',
        'Actual minus revised EUR',
        'Actual minus approved EUR',
        'Step',
        'Step delta EUR',
        'Period',
        'Snapshot',
        'Input SHA-256',
        'Source',
        'Programme report page',
      ];
  const tr = (pair) => pair[sk ? 0 : 1];
  const status = result.future
    ? tr(['Plán', 'Plan only'])
    : result.partial
      ? tr(['Priebežne', 'Partial'])
      : tr(['Celý rok', 'Full year']);
  const lines = result.rows.map((r) => [
    state.year,
    tr(flows[r.flow]),
    tr(scopes[state.scope]),
    r.code,
    tr(scopes[r.scope]),
    r.division ? r.division + ' ' + tr(groups.function[r.division]) : '',
    r.economic + ' ' + tr(groups.economic[r.economic]),
    tr(groups.programme[r.programme]),
    r.count,
    ...[r.approved, r.adjusted, r.actual, r.revision, r.execution, r.overall].map((n) =>
      euro(n, sk)
    ),
    result.step,
    euro(r[result.step], sk),
    status,
    db.asOf,
    db.sha256,
    disclosure(sk),
    result.match?.url ?? '',
  ]);
  return { head, lines };
}

export function evidenceCsv(data, scope, sk) {
  const head = sk
    ? [
        'Rok',
        'Druh',
        'Program',
        'Fáza',
        'Export EUR',
        'Export po zaokrúhlení EUR',
        'Správa EUR',
        'Rozdiel celých EUR',
        'Strana',
        'Správa',
        'SHA-256 PDF',
        'Snímka',
        'SHA-256 vstupu',
        'Zdroj',
        'Obmedzenie',
      ]
    : [
        'Year',
        'Scope',
        'Programme',
        'Measure',
        'Feed EUR',
        'Rounded feed EUR',
        'Report EUR',
        'Whole euro gap',
        'Page',
        'Report',
        'PDF SHA-256',
        'Snapshot',
        'Input SHA-256',
        'Source',
        'Limit',
      ];
  const tr = (pair) => pair[sk ? 0 : 1];
  const lines = checkProgrammes(data, scope).flatMap((ref) =>
    ref.published.map((value, i) => [
      2025,
      tr(scopes[scope]),
      tr(groups.programme[ref.key]),
      tr(
        [
          ['Schválené', 'Approved'],
          ['Upravené', 'Revised'],
          ['Skutočnosť', 'Actual'],
        ][i]
      ),
      euro(ref.feed[i], sk),
      ref.rounded[i] ?? '',
      value,
      ref.difference[i] ?? '',
      ref.page,
      ref.url,
      reportSha,
      data.asOf,
      data.sha256,
      disclosure(sk),
      tr([
        'Rozsah organizácií sa môže líšiť. Rozdiel nie je dôkazom chyby.',
        'Organisational scope may differ. A gap does not prove an error.',
      ]),
    ])
  );
  return { head, lines };
}
