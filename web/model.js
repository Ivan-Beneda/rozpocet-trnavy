import { groups, dimensions, metrics, flows, scopes, municipal2025 } from './labels.js';
export const steps = { revision: ['approved', 'adjusted'], execution: ['adjusted', 'actual'], overall: ['approved', 'actual'] };
export const rowCode = row => [row[1], row[2], row[3] || '-', row[4], row[5]].join('/');
const dimension = { function: 3, economic: 4, programme: 5 };
const amount = { approved: 6, adjusted: 7, actual: 8 };
const sum = (list, idx) => list.reduce((n, r) => n + r[idx], 0);
const choose = (map, val, fb) => (Object.hasOwn(map, val) ? val : fb);
export const pct = (n, total) => (total > 0 ? (100 * n) / total : null);
export function dataset(d) {
  if (
    !d ||
    typeof d.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(d.sha256) ||
    !/^20\d\d-\d\d-\d\d$/.test(d.asOf) ||
    !Array.isArray(d.rows) ||
    !d.rows.length ||
    !Number.isSafeInteger(d.records)
  )
    throw Error('bad snapshot');
  const years = [...new Set(d.rows.map((r) => r[0]))].sort((a, b) => a - b);
  const current = Number(d.asOf.slice(0, 4));
  if (
    years.length < 2 ||
    years.some((y, i) => !Number.isSafeInteger(y) || y !== i + years[0]) ||
    !years.includes(current)
  )
    throw Error('bad years');
  const unique = new Set();
  const absolute = [0, 0, 0];
  for (const r of d.rows) {
    if (
      !Array.isArray(r) || r.length !== 10 ||
      !r.slice(1, 6).every(x => typeof x === 'string') ||
      !Object.hasOwn(flows, r[1]) ||
      !['B', 'K', 'F'].includes(r[2]) ||
      !(r[1] === 'P' ? r[3] === '' : Object.hasOwn(groups.function, r[3])) ||
      !Object.hasOwn(groups.economic, r[4]) ||
      !Object.hasOwn(groups.programme, r[5]) ||
      !r.slice(6).every(Number.isSafeInteger) ||
      r[9] < 1
    )
      throw Error('bad grouping');
    const group = r[0] + '/' + rowCode(r);
    if (unique.has(group)) throw Error('repeated grouping');
    unique.add(group);
    for (let i = 0; i < 3; i++) {
      absolute[i] += Math.abs(r[i+6]);
      if (absolute[i] > 2 ** 52 - 1) throw Error('unsafe subtraction');
    }
  }
  if (sum(d.rows, 9) !== d.records) throw Error('count changed');
  return { ...d, years, current };
}
export function normalize(data, raw) {
  const yr = Number(raw.year);
  const year = data.years.includes(yr) ? yr : data.current - 1;
  const flow = choose(flows, raw.flow, 'V');
  const scope = choose(scopes, raw.scope, 'BK');
  const metric =
    year > data.current && raw.metric === 'actual'
      ? 'adjusted'
      : choose(metrics, raw.metric, year > data.current ? 'adjusted' : 'actual');
  const group = flow === 'P' ? 'economic' : choose(dimensions, raw.group, 'function');
  const compare = Number(raw.compare);
  const base =
    data.years.includes(compare) &&
    compare !== year &&
    (metric !== 'actual' || compare <= data.current)
      ? compare
      : year === data.years[0]
        ? year + 1
        : year - 1;
  const focus =
    typeof raw.focus === 'string' &&
    Object.hasOwn(groups[group], raw.focus) &&
    data.rows.some(
      (r) => r[1] === flow && (raw.view === 'changes' || scope.includes(r[2])) && r[dimension[group]] === raw.focus
    )
      ? raw.focus
      : '';
  const opts = { year, flow, scope, metric, group, compare: base, focus };
  if (raw.basis === 'plan' && metric === 'actual') opts.basis = 'plan';
  if (raw.view === 'changes') {
    opts.view = 'changes';
    opts.step = year > data.current ? 'revision' : choose(steps, raw.step, 'execution');
    if (typeof raw.part === 'string' && records(data, opts).some(r => r[0] === year && rowCode(r) === raw.part)) opts.part = raw.part;
  }
  return opts;
}
export function records(data, s, focus = s.focus) {
  return data.rows.filter(
    (r) => r[1] === s.flow && s.scope.includes(r[2]) && (!focus || r[dimension[s.group]] === focus)
  );
}
export function series(data, s) {
  const all = records(data, s);
  return data.years.map((year) => {
    const rows = all.filter((r) => r[0] === year);
    const approved = sum(rows, 6),
      adjusted = sum(rows, 7);
    const actual = year > data.current ? null : sum(rows, 8);
    const values = { approved, adjusted, actual };
    return {
      year,
      ...values,
      value: values[s.metric],
      count: sum(rows, 9),
      partial: data.current === year,
      future: year > data.current,
      missing: !rows.length,
    };
  });
}
// Missing years have no change. Keep those rows after every comparable
// pair, including pairs with exactly zero change.
export function compareChange(a, b) {
  if (a.diff === null || b.diff === null) return Number(a.diff === null) - Number(b.diff === null);
  return Math.abs(b.diff) - Math.abs(a.diff);
}

export function breakdown(data, s, mode = s.group) {
  const list = records(data, s),
    key = dimension[mode],
    idx = amount[s.metric];
  const now = list.filter((r) => r[0] === s.year),
    ref = list.filter((r) => r[0] === s.compare);
  const all = sum(now, idx);
  return Array.from(new Set([...now, ...ref].map((r) => r[key])))
    .map((code) => {
      const a = now.filter((r) => r[key] === code),
        b = ref.filter((r) => r[key] === code);
      const value = sum(a, idx),
        prev = sum(b, idx),
        count = sum(a, 9),
        former = sum(b, 9);
      return {
        code,
        value,
        prev,
        diff: count && former ? value - prev : null,
        share: count ? pct(value, all) : null,
        count,
        former,
      };
    })
    .sort(
      (a, b) => b.value - a.value || b.prev - a.prev || String(a.code).localeCompare(String(b.code))
    );
}
// Compare observations to the revised amount in the same year.
// A recorded zero is valid, including when the ratio itself has no denominator.
export function variance(point) {
  if (point.missing || point.actual == null || point.adjusted == null) {
    return { diff: null, completion: null };
  }
  return {
    diff: point.actual - point.adjusted,
    completion: pct(point.actual, point.adjusted),
  };
}
export function execution(data, s, mode = s.group) {
  if (s.year > data.current) return [];
  const key = mode === 'scope' ? 2 : dimension[mode];
  const grouped = new Map();
  for (const row of records(data, s)) {
    if (row[0] !== s.year) continue;
    const code = row[key];
    const record = grouped.get(code) ?? { code, adjusted: 0, actual: 0, count: 0 };
    record.adjusted += row[7];
    record.actual += row[8];
    record.count += row[9];
    grouped.set(code, record);
  }
  return Array.from(grouped.values(), (r) => ({ ...r, ...variance(r) }))
    .sort((a, b) => b.actual - a.actual || b.adjusted - a.adjusted || a.code.localeCompare(b.code));
}

export function reconcile(data) {
  return municipal2025.map(([flow, scope, city, other]) => {
    const listed = sum(
      data.rows.filter((r) => r[0] === 2025 && r[1] === flow && r[2] === scope),
      8
    );
    return { flow, scope, listed, city, other, difference: listed - city };
  });
}
