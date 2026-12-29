import { execution, variance, dataset, series, breakdown, compareChange, normalize, pct, reconcile } from './model.js';
import { flows, groups, scopes, metrics, dimensions, source, report, licence } from './labels.js';
import { icon, skyline } from './art.js';
import { ledger, ledgerCsv, evidenceCsv } from './ledger.js';
import { ledgerView, batch } from './ledger-view.js';
const $ = (sel) => document.querySelector(sel);
const root = $('#app');
const sk = new URLSearchParams(location.search).get('lang') !== 'en';
const t = (a, b) => (sk ? a : b),
  tr = (pair) => t(...pair);
document.documentElement.lang = t('sk', 'en');
const locale = t('sk-SK', 'en-IE');
const integer = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
const money = new Intl.NumberFormat(locale, {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
});
const dec = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt = (n) => (n === null ? '—' : money.format(n / 100));
const change = (n) => (n === null ? '—' : (n > 0 ? '+' : '') + fmt(n));
const rate = (n) =>
  n === null
    ? '—'
    : n !== 0 && Math.abs(n) < 0.1
      ? (n > 0 ? '&lt; ' : '−&lt; ') + dec.format(0.1) + ' %'
      : dec.format(n) + ' %';
const label = (g, k) => tr(groups[g][k]);
const caption = (y) =>
  y > db.current ? t('plán', 'plan') : y === db.current ? t('priebežne', 'to date') : '';
const btn = (action, body, cls = '', attrs = '') =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  action +
  '" ' +
  attrs +
  '>' +
  body +
  '</button>';
const date = (s) =>
  new Date(s + 'T00:00:00Z').toLocaleDateString(locale, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
const selected = (a, b) => (String(a) === String(b) ? ' selected' : '');
const options = (years, val) =>
  years
    .slice()
    .reverse()
    .map(
      (y) =>
        '<option value="' +
        y +
        '"' +
        selected(y, val) +
        '>' +
        y +
        (caption(y) ? ' · ' + caption(y) : '') +
        '</option>'
    )
    .join('');
const selections = (name, collection, desc) =>
  '<label for="' +
  name +
  '"><span>' +
  desc +
  '</span><select id="' +
  name +
  '">' +
  Object.entries(collection)
    .map(
      ([k, v]) => '<option value="' + k + '"' + selected(k, state[name]) + '>' + tr(v) + '</option>'
    )
    .join('') +
  '</select></label>';
const tabset = (key, values, aria) =>
  '<div class="tabs ' +
  key +
  '" role="group" aria-label="' +
  aria +
  '">' +
  Object.entries(values)
    .map(([k, p]) => btn(key + ':' + k, tr(p), '', 'aria-pressed="' + (k === state[key]) + '"'))
    .join('') +
  '</div>';
const years = () => db.years.filter((y) => state.metric !== 'actual' || y <= db.current);
let db,
  state,
  sort = 'value',
  filter = '',
  pageSize = 10;
const sortLabels = {
  value: ['Sumy', 'Amount'],
  diff: ['Zmeny', 'Change'],
  title: ['Názvy', 'Name'],
};
const plan = () => state.basis === 'plan';
const changes = () => state.view === 'changes';
const book = ledgerView({ t, tr, fmt, change, btn, label, integer, date });
let reportScope = 'BK', reportMetric = 'actual';
const completionLabel = () => state.flow === 'V' ? t('Čerpanie', 'Spent') : t('Plnenie', 'Received');
const varianceLabel = () => t('Odchýlka', 'Variance');
function track(point) {
  if (state.metric !== 'actual' || point.missing) return '';
  const { diff, completion } = variance(point);
  const ceiling = Math.max(100, completion || 0);
  const label = t('z upraveného rozpočtu', 'of revised budget');
  const bar = completion == null ? '' :
    '<div class="targetLine" aria-hidden="true" style="--target:' + (10000 / ceiling) +
      '%;--actual:' + Math.max(0, 100 * completion / ceiling) + '%"></div>';
  return '<div class="outturn"><div><span>' +
    (completion == null ? t('Odchýlka od rozpočtu', 'Budget variance') :
      '<strong>' + rate(completion) + '</strong> ' + label) +
    '</span><b>' + change(diff) + '</b></div>' + bar + '</div>';
}

function basisSwitch() {
  if (state.year > db.current) return '';
  const selected = plan();
  const toggle = (id, label, active) =>
    btn('basis:' + id, label, '', 'aria-pressed="' + active + '" aria-controls="rows"');
  return '<div class="basis" role="group" aria-label="' + t('Porovnanie v tabuľke', 'Table comparison') + '">' +
    toggle('years', t('Porovnať roky', 'Compare years'), !selected) +
    toggle('plan', t('Plán a skutočnosť', 'Budget vs actual'), selected) + '</div>';
}

function planCells(item, max) {
  const size = 50 * Math.abs(item.diff) / max;
  const span = '<i aria-hidden="true" class="diverge" style="--l:' +
    (item.diff < 0 ? 50 - size : 50) + '%;--w:' + size + '%"></i>';
  return '<td data-title="' + tr(metrics.adjusted) + '">' + fmt(item.adjusted) + '</td>' +
    '<td class="now" data-title="' + tr(metrics.actual) + '">' + fmt(item.actual) + '</td>' +
    '<td class="delta" data-title="' + varianceLabel() + '"><div class="balance ' +
    (item.diff > 0 ? 'above' : '') + '">' + span + '<span>' + change(item.diff) + '</span></div></td>' +
    '<td data-title="' + completionLabel() + '">' + rate(item.completion) + '</td>';
}

function planNote() {
  const provisional = state.year === db.current ? ' · ' + caption(state.year) : '';
  return '<caption><b>' + state.year + provisional + '</b> · ' +
    t('Odchýlka je skutočná suma mínus upravený rozpočet. Pomlčka znamená, že percento sa nedá určiť.',
      'Variance is the actual amount minus the revised budget. A dash means no percentage can be calculated.') +
    '</caption>';
}

function detailExecution(item) {
  const mode = state.flow === 'P' ? 'scope' : state.group === 'economic' ? 'function' : 'economic';
  const lines = execution(db, state, mode).sort(compareChange);
  const rows = lines.map(r => {
    const name = mode === 'scope' ? tr(scopes[r.code]) : label(mode, r.code);
    return '<div><dt>' + name + '</dt><dd>' + change(r.diff) + '</dd></div>';
  });
  return '<tr class="detail"><td colspan="5"><div><h3>' + label(state.group, item.code) + ' · ' +
    varianceLabel() + ' ' + state.year + '</h3><dl>' + rows.join('') +
    '</dl><div class="extraControls">' + btn('detail-ledger', book.title()) + btn('trend', t('Pozrieť vývoj v čase', 'View trend')) +
    btn('clear', t('Zrušiť výber', 'Clear selection') + icon('close')) + '</div></div></td></tr>';
}

function exportExecution() {
  const head = [t('Rok', 'Year'), t('Tok', 'Direction'), t('Rozsah', 'Scope'),
    t('Členenie', 'Dimension'), t('Kategória', 'Category'), tr(metrics.adjusted) + ' EUR',
    tr(metrics.actual) + ' EUR', varianceLabel() + ' EUR', completionLabel() + ' %',
    t('Stav', 'Status'), t('Počet riadkov', 'Entries'), t('Snímka', 'Snapshot'), t('Zdroj', 'Source')];
  const lines = visible().map(r => [state.year, tr(flows[state.flow]), tr(scopes[state.scope]),
    tr(dimensions[state.group]), label(state.group, r.code),
    asEuro(r.adjusted), asEuro(r.actual), asEuro(r.diff),
    r.completion == null ? '' : r.completion.toFixed(2).replace('.', sk ? ',' : '.'),
    caption(state.year), r.count, db.asOf, 'Mesto Trnava · CC BY 4.0 · ' + source]);
  save(head, lines, 'trnava-' + state.year + '-' + state.flow + '-' + state.group + '-plan-' + t('sk', 'en') + '.csv');
}

function compareControl() {
  if (!changes()) return `<label for="compare"><span>${plan() ? t('Základ grafu', 'Chart baseline') : t('Porovnať s', 'Compare with')}</span><select id="compare">${options(
   years().filter((y) => y !== state.year),
   state.compare
 )}</select></label>`;
  if (state.flow === 'P') return '<span class="revenue-group">' + tr(dimensions.economic) + '</span>';
  return selections('group', dimensions, t('Členenie', 'Group by'));
}

function masthead() {
  return `<header>
 <div class="mast"><div>${icon('book')} <b>${t('Verejné financie', 'Public finances')}</b>
 <span>${db.years[0]} — ${db.years.at(-1)}</span></div>
 <div class="tools">${btn('about', icon('info') + t('Zdroje a výpočet', 'Sources & methods'))}
 ${btn('share', icon('share') + t('Zdieľať', 'Share'))}
 ${btn('print', icon('print') + '<span>' + t('Tlačiť', 'Print') + '</span>', '', 'aria-label="' + t('Tlačiť', 'Print') + '"')}</div>
 </div>
 <div class="intro"><div><h1>${t('Rozpočet Trnavy', 'Trnava budget')}</h1>
 <p>${t('Nezávislý prehľad údajov mesta', 'Independent view of municipal data')} <span>·</span> <time>${date(db.asOf)}</time></p></div>${skyline()}</div>
 ${book.navigation(changes())}
 <div class="filters">
 ${tabset('flow', flows, t('Smer', 'Direction'))}
 <label for="year"><span>${t('Rok', 'Year')}</span><select id="year">${options(db.years, state.year)}</select></label>
 ${selections('scope', scopes, t('Rozpočet', 'Scope'))}
 ${compareControl()}
 </div></header>`;
}
function trend(points) {
  const max = Math.max(100, ...points.map((d) => d.value || 0));
  const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / (magnitude / 4)) * (magnitude / 4);
  const gridLabel = (n) =>
    top >= 1e8
      ? dec.format(n / 1e8) + t(' mil.', 'm')
      : top >= 1e5
        ? dec.format(n / 1e5) + t(' tis.', 'k')
        : integer.format(n / 100);
  return `<div class="trend"><div class="plot">
 ${[1, 0.5, 0].map((frac) => '<div class="gridline" style="bottom:' + frac * 100 + '%"><span>' + gridLabel(frac * top) + '</span></div>').join('')}
 <div id="yearRail" tabindex="0" role="region" aria-label="${t('Vývoj po rokoch', 'Annual series')}"><div class="yearBars">
 ${points
   .map((d) => {
     const chosen = d.year === state.year;
     const previous = d.year === state.compare;
     const disabled = d.value === null;
     const unavailable = d.missing || disabled;
     const line =
       d.year +
       ' · ' +
       (disabled
         ? t('Bez skutočnosti', 'No actuals')
         : d.missing
           ? t('Bez položiek', 'No items')
           : fmt(d.value));
     const cls =
       'bar' +
       (previous ? ' ref' : '') +
       (d.partial && state.metric === 'actual' ? ' partial' : '') +
       (unavailable ? ' empty' : '');
     return btn(
       'year:' + d.year,
       '<i style="--height:' +
         (unavailable ? 0 : (100 * d.value) / top) +
         '%"></i><span>' +
         d.year +
         '</span>',
       cls,
       'aria-pressed="' +
         chosen +
         '" data-legend="' +
         line +
         '" aria-label="' +
         line +
         '" ' +
         (disabled ? 'disabled' : '')
     );
   })
   .join('')}
 </div></div></div>
 <div id="railControls" hidden>
   ${btn('shift:back', '←', '', 'aria-label="' + t('Staršie roky', 'Earlier years') + '" aria-controls="yearRail"')}
   <span></span>
   ${btn('shift:next', '→', '', 'aria-label="' + t('Novšie roky', 'Later years') + '" aria-controls="yearRail"')}
 </div>
 <div class="legend"><span><i></i>${state.year}</span><span class="previous"><i></i>${state.compare}</span>
 <output id="hover" aria-live="polite">${state.metric === 'actual' ? t('Šrafované · priebežný rok', 'Hatched · year to date') : t('Vyber stĺpec roka', 'Select a year')}</output>${btn('amounts', t('Roky', 'Years'), 'seriesCsv openYears', 'aria-haspopup="dialog"')}${btn('series', icon('down') + 'CSV', 'seriesCsv', 'aria-label="' + t('CSV · Exportovať vývoj v čase', 'CSV · Export time series') + '"')}</div></div>`;
}
let railObserver;
function centerYear(bar) {
  const rail = $('#yearRail');
  if (bar && rail.clientWidth < rail.scrollWidth) {
    rail.scrollLeft = bar.offsetLeft - (rail.clientWidth - bar.offsetWidth) / 2;
  }
}
function setupRail() {
  const rail = $('#yearRail');
  const controls = $('#railControls');
  function labelRange() {
    const { clientWidth, scrollWidth, scrollLeft } = rail;
    const clipped = scrollWidth > clientWidth + 1;
    controls.hidden = !clipped;
    rail.tabIndex = clipped ? 0 : -1;
    if (!clipped) return;
    const step = scrollWidth / db.years.length;
    const first = Math.max(0, Math.round(scrollLeft / step));
    const last = Math.min(db.years.length - 1, Math.round((scrollLeft + clientWidth) / step) - 1);
    controls.querySelector('span').textContent = db.years[first] + ' – ' + db.years[last];
    controls.querySelector('button').disabled = scrollLeft < 1;
    controls.querySelector('button:last-child').disabled = scrollWidth - clientWidth - scrollLeft < 1;
  }
  function position() {
    centerYear(rail.querySelector('.bar[aria-pressed=true]'));
    labelRange();
  }
  railObserver?.disconnect();
  railObserver = new ResizeObserver(position);
  railObserver.observe(rail);
  rail.addEventListener('scroll', labelRange, { passive: true });
  position();
}
function overview() {
  const points = series(db, state);
  const d = points.find((p) => p.year === state.year),
    b = points.find((p) => p.year === state.compare);
  const delta = d.value - b.value,
    focus = state.focus;
  const canCompare = !d.missing && !b.missing;
  const rel = canCompare ? pct(delta, b.value) : null;
  return `<section class="summary" aria-label="${t('Ročný prehľad', 'Annual overview')}"><div class="headline">
 <div class="kicker">${tr(flows[state.flow])} · ${tr(metrics[state.metric])} · ${state.year}</div>
 ${focus ? btn('clear', label(state.group, focus) + icon('close'), 'chip', 'aria-label="' + t('Zrušiť filter', 'Clear filter') + ' ' + label(state.group, focus) + '"') : ''}
 <h2>${d.missing ? '—' : fmt(d.value)}</h2>
 <p class="difference">${canCompare ? '<strong>' + (rel === null ? change(delta) : (rel > 0 ? '+' : '') + rate(rel)) + '</strong> ' + t('oproti roku', 'vs') + ' ' + b.year + (rel === null ? '' : ' <span>(' + change(delta) + ')</span>') : t('Jeden rok nemá zodpovedajúce položky.', 'A matching year has no records.')}</p>
 ${track(d)}
 </div>
 <div class="trendbox">${trend(points)}</div>
 <div class="metrics" role="group" aria-label="${t('Verzia rozpočtu', 'Budget measure')}">
 ${Object.entries(metrics)
   .map(([key, title]) =>
     btn(
       'metric:' + key,
       '<i></i><span>' + tr(title) + '</span><b>' + (d.missing ? '—' : fmt(d[key])) + '</b>',
       '',
       'aria-pressed="' + (key === state.metric) + '" ' + (d[key] === null ? 'disabled' : '')
     )
   )
   .join('')}
 </div>
 </section>
 <div class="context"><span>${t('Záznamy vo výbere', 'Source entries')} <b>${integer.format(d.count)}</b></span>
 ${d.future || b.future ? '<strong>' + t('Budúci rok je plán. Skutočnosť ešte nie je dostupná.', 'Future years are plans. Actuals are unavailable.') + '</strong>' : d.partial || b.partial ? '<strong>' + t('Rok ', 'Year ') + db.current + t(' je zatiaľ neúplný.', ' is incomplete.') + '</strong>' : ''}
 ${btn('audit', icon('doc') + (state.year === 2025 && state.flow === 'V' && state.scope.includes('B') && state.metric === 'actual' ?
   t('Záverečný účet uvádza o 48 467,07 € vyššie bežné výdavky mesta', 'City report shows €48,467.07 more in operating expenses') :
   t('Porovnanie so záverečným účtom 2025', 'Check against the 2025 report')))}</div>`;
}
function tableControls() {
  return `<section class="rows" aria-labelledby="breakdown"><div class="lineTitle"><h2 id="breakdown">${state.flow === 'V' ? (state.metric === 'actual' ? t('Kam išli peniaze', 'Where funds go') : t('Plánované výdavky', 'Planned expenditure')) : t('Zdroje príjmov', 'Sources of revenue')}</h2>${btn('csv', icon('down') + t('Stiahnuť CSV', 'Download CSV'), 'download')}</div>
 ${basisSwitch()}
 <div class="tablebar">
 ${state.flow === 'P' ? '<b>' + tr(dimensions.economic) + '</b>' : tabset('group', dimensions, t('Členenie', 'Group by'))}
 <div class="inputs"><label class="find">${icon('search')}<input id="filter" type="search" autocapitalize="off" placeholder="${t('Hľadať', 'Search')}" aria-label="${t('Hľadať kategóriu', 'Search categories')}"></label><label><select id="sort" aria-label="${t('Zoradiť podľa', 'Sort by')}">${Object.entries(
   plan() ? { ...sortLabels, diff: ['Odchýlky', 'Variance'] } : sortLabels
 )
   .map(([k, v]) => '<option value="' + k + '"' + selected(k, sort) + '>' + tr(v) + '</option>')
   .join('')}</select></label></div></div>
 <div id="rows"></div></section>`;
}
const norm = (v) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
function visible() {
  const q = norm(filter),
    group = state.group;
  const rows = (plan() ? execution : breakdown)(db, { ...state, focus: '' }).filter(
    (d) =>
      !q || norm(label(group, d.code) + ' ' + (group === 'programme' ? '' : d.code)).includes(q)
  );
  if (sort === 'diff') rows.sort(compareChange);
  if (sort === 'title')
    rows.sort((a, b) => label(group, a.code).localeCompare(label(group, b.code), locale));
  return rows;
}
function drawRows() {
  const list = visible();
  const cut = list.length > pageSize;
  const group = state.group;
  const max = Math.max(1, ...list.map(i => Math.abs(i.diff ?? 0)));
  const note = plan() ? planNote() : list.some((item) => item.diff === null || item.share === null)
    ? `<caption>${t('Pomlčka označuje chýbajúci údaj alebo neurčitý podiel. Zmenu uvádzame len pri údajoch za oba roky.', 'A dash marks an unavailable value or undefined share. Changes require entries for both years.')}</caption>`
    : '';
  const headers = plan()
    ? [tr(metrics.adjusted) + ' · €', tr(metrics.actual) + ' · €', varianceLabel() + ' · €', completionLabel()]
    : [state.year + ' · €', t('Podiel', 'Share'), state.compare + ' · €', t('Zmena', 'Change') + ' · €'];
  const row = (item, index) => {
    const active = item.code === state.focus;
    const subtitle = group === 'programme' ? '' : item.code;
    const start = `<tr class="line ${active ? 'active' : ''} ${index >= pageSize ? 'more' : ''}">
  <th scope="row">${btn('focus:' + item.code, '<span class="rowLabel">' + (subtitle ? '<small>' + subtitle + '</small>' : '') + label(group, item.code) + '</span>' + icon('arrow'), 'category', 'aria-expanded="' + active + '"')}</th>`;
    if (plan()) return start + planCells(item, max) + '</tr>' + (active ? detailExecution(item) : '');
    const share = item.share === null
      ? '—'
      : `<div><i style="--fraction:${Math.max(0, Math.min(100, item.share))}%"></i><span>${rate(item.share)}</span></div>`;
    return start + `
  <td class="now" data-title="${state.year}">${item.count ? fmt(item.value) : '—'}</td>
  <td class="share" data-title="${t('Podiel', 'Share')}">${share}</td>
  <td data-title="${state.compare}">${item.former ? fmt(item.prev) : '—'}</td>
  <td data-title="${t('Zmena', 'Change')}" class="delta">${change(item.diff)}</td>
  </tr>${active ? detailRow(item) : ''}`;
  };
  $('[data-do="csv"]').disabled = !list.length;
  $('#rows').innerHTML = list.length
    ? `<table class="${plan() ? 'execution' : ''}">${note}
 <thead><tr><th scope="col">${tr(dimensions[group])}</th>${headers.map(h => '<th scope="col">' + h + '</th>').join('')}</tr></thead>
 <tbody>${list.map(row).join('')}</tbody></table>
 ${cut ? btn('more', t('Zobraziť všetky kategórie', 'Show all categories') + ' (' + list.length + ')', 'showAll') : ''}`
    : '<p class="noRows">' +
      t('Žiadna kategória nevyhovuje filtru.', 'No categories match the filter.') +
      '</p>';
}
function detailRow(item) {
  const mode =
    state.group === 'economic' ? (state.flow === 'P' ? 'programme' : 'function') : 'economic';
  const rows = breakdown(db, state, mode).filter((r) => r.count);
  const by = state.flow === 'P' && state.group === 'economic';
  const list = by
    ? ['B', 'K', 'F']
        .filter((k) => state.scope.includes(k))
        .map((k) => {
          const d = series(db, { ...state, scope: k }).find((x) => x.year === state.year);
          return d.missing ? null : [tr(scopes[k]), d.value];
        })
        .filter(Boolean)
    : rows.map((r) => [label(mode, r.code), r.value]);
  return `<tr class="detail"><td colspan="5"><div><h3>${label(state.group, item.code)} · ${state.year}</h3>
 ${list.length ? '<dl>' + list.map(([name, value]) => '<div><dt>' + name + '</dt><dd>' + fmt(value) + '</dd></div>').join('') + '</dl>' : '<p>' + t('Za tento rok chýbajú záznamy.', 'No records for this year.') + '</p>'}
 <div class="extraControls">${btn('detail-ledger', book.title())}${btn('trend', t('Pozrieť vývoj v čase', 'View trend'))}${btn('clear', t('Zrušiť výber', 'Clear selection') + icon('close'))}</div>
 </div></td></tr>`;
}

function methodology() {
  return `<h2 id="modalHeading">${t('Odkiaľ sú čísla', 'How this works')}</h2>
 <p>${t('Prehľad zobrazuje súčty riadkov z jedného exportu mestského rozpočtu. V súbore sa vyskytuje jediný identifikátor organizácie. Rozpočtové organizácie preto nepripočítavame a z rozdielu príjmov a výdavkov neurčujeme výsledok hospodárenia mesta.', 'The explorer totals the entries in one municipal export. It contains one organisation identifier. We do not add other budget organisations or use the gap between the two feeds to estimate the full municipal balance.')}</p>
 <dl class="facts">
 <div><dt>${t('Vydavateľ', 'Publisher')}</dt><dd><a href="${source}" target="_blank" rel="noopener">Mesto Trnava · Programový rozpočet</a></dd></div>
 <div><dt>${t('Snímka', 'Retrieved')}</dt><dd>${date(db.asOf)} · ${integer.format(db.records)} ${t('riadkov', 'entries')}</dd></div>
 <div><dt>${t('Licencia dát', 'Data licence')}</dt><dd><a href="${licence}" target="_blank" rel="noopener">CC BY 4.0</a></dd></div></dl>
 <h3>${t('Výpočet', 'Calculation')}</h3>
 <p>${t('Schválené sumy sú pôvodný rozpočet, upravené zohľadňujú zmeny počas roka. Skutočnosť uvádza stav čerpania alebo príjmov vo výstupe. Rozdiely počítame v eurocentoch. Percentuálna zmena používa ako základ porovnávací rok. Pri nulovom základe ju neuvádzame.', 'Approved figures are initial amounts. Revised figures include subsequent amendments. Actuals reflect spending or receipts recorded in the source. Amounts and differences use integer cents. Percentage change uses the comparison year as baseline and is omitted if that baseline is zero.')}</p>
 <p>${t('Sumy sú v bežných cenách. Predvolený súčet obsahuje bežný a kapitálový rozpočet. Finančné operácie sa dajú pridať osobitne. Roky za dátumom výstupu sú plány. Nula v budúcom čerpaní neznamená nulové výdavky.', 'Amounts are nominal. The default combines operating and capital budgets. Financial transactions are optional. Years beyond the snapshot are plans. A zero in a future actuals field is treated as unavailable.')}</p>
 <p>${t('Čerpanie a plnenie porovnávajú skutočnú sumu s upraveným rozpočtom toho istého roka. Percento uvádzame len pri kladnom rozpočte. Úsečky vľavo od stredu označujú nižšiu sumu, vpravo vyššiu. Dĺžka vychádza z najväčšej absolútnej odchýlky po filtrovaní.', 'The execution table compares actuals with the revised budget in the same year. Percentages require a positive budget. Bars left of centre show lower amounts, bars to the right higher amounts. The largest absolute variance after filtering sets the scale.')}</p>
 <h3>${t('Rozklad zmien', 'Budget changes')}</h3>
 <p>${t('V rámci jedného roka vyber dve fázy. Od druhej sumy odpočítame prvú. Každý riadok spája jeden druh rozpočtu, oblasť, ekonomickú podskupinu a program. Príjmy nemajú funkčnú oblasť. Číslo skupiny sa zhoduje s kľúčom v CSV. Súčtom zvýšení a znížení musí byť čistá zmena. Kontrolný rozdiel je vtedy nula.', 'Select two measures within one year. The change is the second value minus the first. Each group combines scope, function, economic subgroup and programme. Revenue has no function. A group’s key matches its CSV key. Increases and decreases must add up to the net change. The sum check should then be zero.')}</p>
 <p>${t('Programy v správe 2025 porovnávame s exportom zaokrúhleným na celé eurá až po sčítaní. Spoločný údaj za oba druhy preberáme priamo z príslušnej strany správy. Súčet osobitne zaokrúhlených súm sa môže o euro líšiť.', 'For the 2025 programme report, round the feed to whole euros only after adding up the groups. We use the report’s published combined total. The sum of individually rounded subtotals can differ by one euro.')}</p>
 <h3>${t('Členenie a úpravy', 'Grouping and transformations')}</h3>
 <p>${t('Oblasti používajú prvé dve číslice funkčnej klasifikácie. Ekonomické členenie používa trojmiestnu podskupinu. Názvy sú skrátené a preložené. Jeden program môže v rôznych rokoch zmeniť číslo alebo názov. Programy porovnávame podľa názvu s explicitnými opravami preklepov. Pomlčka v tabuľke označuje chýbajúci údaj alebo neurčitý podiel. Pri radení podľa zmeny sú najprv najväčšie rozdiely bez ohľadu na znamienko. Ak chýba údaj za jeden z rokov, kategória je na konci.', 'Functions use the first two classification digits. Economic categories use the three-digit subgroup. Labels are shortened and translated. Programme numbers and names may change across years. Programme names are matched with explicit spelling corrections. A dash marks an unavailable value or undefined share. Sorting by change puts the largest absolute differences first. Categories missing either year appear last.')}</p>
 <p><a href="https://github.com/Ivan-Beneda/rozpocet-trnavy/blob/main/aggregate.py" target="_blank" rel="noopener">${t('Spracovanie dát v Pythone', 'Python pipeline')}</a></p>
 <details><summary>SHA-256 · ${t('zdrojový súbor', 'input snapshot')}</summary><code>${db.sha256}</code></details>
 ${btn('audit', icon('doc') + t('Porovnať rok 2025', 'Check 2025'), 'alt')}`;
}
function amounts() {
  const title = t('Sumy podľa rokov', 'Amounts by year');
  const scope = [tr(flows[state.flow]), tr(metrics[state.metric]), tr(scopes[state.scope])];
  if (state.focus) scope.push(label(state.group, state.focus));
  const rows = series(db, state)
    .slice()
    .reverse()
    .map((point) => {
      const amount =
        point.value === null
          ? t('Bez skutočnosti', 'No actuals')
          : point.missing
            ? t('Bez položiek', 'No items')
            : fmt(point.value);
      const detail = caption(point.year);
      const text =
        '<b>' + point.year + '</b><small>' + detail + '</small><span>' + amount + '</span>';
      return (
        '<li>' +
        btn(
          'chooseYear:' + point.year,
          text,
          'amountYear',
          'aria-pressed="' +
            (point.year === state.year) +
            '" ' +
            (point.value === null ? 'disabled' : '')
        ) +
        '</li>'
      );
    })
    .join('');
  return (
    '<h2 id="modalHeading">' +
    title +
    '</h2><p>' +
    scope.join(' · ') +
    '</p><ul class="amountList">' +
    rows +
    '</ul>'
  );
}

function audit() {
  const data = reconcile(db);
  return `<h2 id="modalHeading">${t('Kontrola údajov za rok 2025', '2025 source comparison')}</h2>
 <p>${t('Porovnávame skutočné sumy exportu s údajmi za samotné mesto na strane 35. Rozpočtové organizácie (RO) sú uvedené osobitne. Výber z grafu sa na túto kontrolu nevzťahuje.', 'This compares recorded amounts with the city-only figures on page 35. Budget organisations (BO) are separate. The explorer’s current filters have no effect here.')}</p>
 <div class="audit">${data
   .map(
     (
       r
     ) => `<section class="${r.difference ? 'differs' : ''}"><h3>${tr(flows[r.flow])} · ${tr(scopes[r.scope])}</h3>
 <dl><div><dt>${t('Export', 'Feed')}</dt><dd>${fmt(r.listed)}</dd></div>
 <div><dt>${t('Mesto v PDF', 'City in PDF')}</dt><dd>${fmt(r.city)}</dd></div>
 <div><dt>${t('Rozdiel', 'Difference')}</dt><dd>${change(r.difference)}</dd></div>
 <div><dt>${t('RO osobitne', 'BO separately')}</dt><dd>${fmt(r.other)}</dd></div></dl></section>`
   )
   .join('')}</div>
 <p>${t('Pri bežných výdavkoch je medzi zdrojmi rozdiel. Z dostupných údajov nemožno určiť jeho príčinu. Pôvodný súčet exportu zostáva zachovaný.', 'Operating expenditure differs. The available data does not establish a cause. The chart keeps the original unadjusted feed total.')}</p>
 <a href="${report}" target="_blank" rel="noopener">${t('Záverečný účet a hodnotiaca správa 2025 · str. 35 (PDF)', 'Annual financial report 2025 · p. 35 (PDF)')}</a>`;
}
// The portfolio expands an embedded document to content height. Centre a
// native modal in the *visible* slice, including when its frame is taller
// than the window. An opaque cross-origin frame simply uses native layout.
function fitDialog(d) {
  const frame = window.frameElement;
  if (!frame || !frame.isConnected) return;
  const sync = () => {
    const height = parent.innerHeight;
    const frameY = frame.getBoundingClientRect().top;
    const start = Math.max(0, -frameY),
      end = Math.min(innerHeight, height - frameY);
    const visible = end - start;
    if (visible < 210) return;
    d.style.maxHeight = Math.min(740, visible - 24) + 'px';
    d.style.margin = '0 auto';
    d.style.bottom = 'auto';
    d.style.top = start + Math.max(12, (visible - d.getBoundingClientRect().height) / 2) + 'px';
  };
  sync();
  parent.addEventListener('scroll', sync, { passive: true });
  parent.addEventListener('resize', sync);
  d.addEventListener(
    'close',
    () => {
      parent.removeEventListener('scroll', sync);
      parent.removeEventListener('resize', sync);
    },
    { once: true }
  );
}
function modal(markup) {
  $('dialog')?.close();
  const d = document.createElement('dialog');
  d.setAttribute('aria-labelledby', 'modalHeading');
  d.innerHTML =
    btn('close', icon('close'), 'dismiss', 'aria-label="' + t('Zavrieť', 'Close') + '"') + markup;
  document.body.appendChild(d);
  d.showModal();
  fitDialog(d);
  d.addEventListener('close', () => d.remove());
}
function serialize() {
  const params = new URLSearchParams({ lang: t('sk', 'en') });
  for (const [k, v] of Object.entries(state)) if (v !== '') params.set(k, String(v));
  return location.origin + location.pathname + '?' + params.toString();
}
function render() {
  const old = document.activeElement,
    key = old?.getAttribute('data-do');
  railObserver?.disconnect();
  root.classList.toggle('show-ledger', changes());
  root.innerHTML =
    masthead() +
    (changes() ? book.panel(db, state) : overview() + tableControls()) +
    `<footer><span><a href="${source}" target="_blank" rel="noopener">Mesto Trnava</a> · ${t('spracované údaje', 'adapted data')} · <a href="${licence}" target="_blank" rel="noopener">CC BY 4.0</a></span>
 <span>${t('Zobrazené sumy sú súčty riadkov exportu.', 'Figures are sums of feed entries.')}</span>
 ${btn('about', t('Metodika', 'Methods'))}</footer>
 <div class="printSource">${source} · ${date(db.asOf)} · ${!changes() && state.metric === 'actual' ? t('Šrafovaný rok je priebežný.', 'Hatching indicates a partial year.') : ''}${state.year === 2025 && state.flow === 'V' && state.scope.includes('B') && (changes() || state.metric === 'actual') ? '<p>' + t('Za celé bežné výdavky je súčet exportu o 48 467,07 € nižší ako suma za mesto na strane 35 záverečného účtu 2025. Príčina nie je potvrdená.', 'For 2025, the operating expenditure total in the export is €48,467.07 lower than the city-only figure on p. 35 of the annual report. The cause is unconfirmed.') + '</p>' : ''}</div>`;
  if (!changes()) {
    $('#filter').value = filter;
    drawRows();
    setupRail();
  }
  if (key)
    Array.from(document.querySelectorAll('[data-do]'))
      .find((el) => el.dataset.do === key)
      ?.focus({ preventScroll: true });
  if (old?.id) document.getElementById(old.id)?.focus({ preventScroll: true });
}
function update(fields) {
  if (changes() && !Object.hasOwn(fields, 'part')) fields = { ...fields, part: '' };
  state = normalize(db, { ...state, ...fields });
  if (state.focus) pageSize = 100;
  if (fields.group || fields.flow) {
    filter = '';
    pageSize = state.focus ? 100 : 10;
  }
  history.replaceState(null, '', serialize());
  render();
}
function asEuro(cents) {
  if (cents === null) return '';
  const str = (cents / 100).toFixed(2);
  return sk ? str.replace('.', ',') : str;
}
function download() {
  if (plan()) return exportExecution();
  const group = state.group,
    lang = t('sk', 'en');
  const head = [
    t('Rok', 'Year'),
    t('Tok', 'Direction'),
    t('Rozsah', 'Scope'),
    t('Členenie', 'Dimension'),
    t('Kategória', 'Category'),
    t('Miera', 'Measure'),
    'EUR',
    t('Porovnávací rok', 'Base year'),
    'EUR ' + state.compare,
    t('Zmena v EUR', 'Change EUR'),
    t('Počet riadkov', 'Entry count'),
    t('Snímka', 'As of'),
    t('Zdroj', 'Source'),
  ];
  const lines = visible().map((r) => [
    state.year,
    tr(flows[state.flow]),
    tr(scopes[state.scope]),
    tr(dimensions[group]),
    label(group, r.code),
    tr(metrics[state.metric]),
    r.count ? asEuro(r.value) : '',
    state.compare,
    r.former ? asEuro(r.prev) : '',
    asEuro(r.diff),
    r.count,
    db.asOf,
    'Mesto Trnava · CC BY 4.0 · ' + source,
  ]);
  save(head, lines, 'trnava-' + state.year + '-' + state.flow + '-' + group + '-' + lang + '.csv');
}

function seriesCsv() {
  const points = series(db, state);
  const head = [
    t('Rok', 'Year'),
    t('Tok', 'Direction'),
    t('Rozsah', 'Scope'),
    t('Kategória', 'Category'),
    ...Object.values(metrics).map((p) => tr(p) + ' EUR'),
    t('Stav', 'Status'),
    t('Počet riadkov', 'Entry count'),
    t('Snímka', 'Snapshot'),
    t('Zdroj', 'Source'),
  ];
  const lines = points.map((r) => [
    r.year,
    tr(flows[state.flow]),
    tr(scopes[state.scope]),
    state.focus ? label(state.group, state.focus) : t('Všetky', 'All'),
    ...Object.keys(metrics).map((k) => (r.missing ? '' : asEuro(r[k]))),
    caption(r.year),
    r.count,
    db.asOf,
    'Mesto Trnava · CC BY 4.0 · ' + source,
  ]);
  save(head, lines, 'trnava-' + state.flow + '-' + db.years[0] + '-' + db.years.at(-1) + '.csv');
}

function save(head, lines, name) {
  const quote = (v) => '"' + String(v).replaceAll('"', '""') + '"';
  const payload = [head, ...lines].map((row) => row.map(quote).join(sk ? ';' : ',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob(['\ufeff' + payload + '\r\n'], { type: 'text/csv;charset=utf-8' })
  );
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}
function reveal(selector, block = 'start') {
  const node = $(selector);
  if (!node) return;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block, behavior: 'instant' });
}

let reportReturn;
window.addEventListener('beforeprint', () => {
  const dialog = $('dialog[open] #programme-report')?.closest('dialog');
  if (!dialog || $('#report-paper')) return;
  // Content outside a modal is inert and would lose the table structure in tagged PDFs.
  reportReturn = { control: document.activeElement, top: dialog.scrollTop };
  dialog.insertAdjacentHTML('afterbegin', book.paperReport(db, reportScope, reportMetric));
});
window.addEventListener('afterprint', () => {
  const paper = $('#report-paper');
  const dialog = paper?.closest('dialog[open]');
  paper?.remove();
  if (dialog && reportReturn) {
    const { control, top } = reportReturn;
    dialog.scrollTop = top;
    if (dialog.contains(control)) control.focus({ preventScroll: true });
  }
  reportReturn = null;
});

function updateReport(id) {
  const panel = $('#programme-report');
  if (!panel) return;
  panel.innerHTML = book.reportContent(db, reportScope, reportMetric);
  reveal(id, 'nearest');
}

function announceLine() {
  const detail = $('#evidence');
  $('#reading').textContent = detail ? detail.innerText.split('\n').slice(0, 4).join(' · ') +
    ' · ' + $('.equates').textContent : $('.no-groups')?.textContent || '';
}

function openLedger(extras = {}) {
  update({ view: 'changes', part: '', ...extras });
  reveal('#ledger-heading');
}

document.addEventListener('click', async (e) => {
  const target = e.target.closest('button[data-do]');
  if (!target || target.disabled) return;
  const [op, v] = target.dataset.do.split(':');
  switch (op) {
    case 'dashboard':
      if (changes()) {
        filter = '';
        update({ view: '' });
      }
      break;
    case 'ledger':
    case 'detail-ledger':
      if (!changes()) openLedger();
      else reveal('#ledger-heading');
      break;
    case 'step':
      update({ step: v });
      announceLine();
      break;
    case 'bucket':
      filter = '';
      update({ focus: v });
      reveal('#categories summary', 'nearest');
      announceLine();
      break;
    case 'sheet': {
      const current = ledger(db, state);
      const n = Math.floor(current.rows.indexOf(current.selected) / batch);
      const row = current.rows[(n + (v === 'next' ? 1 : -1)) * batch];
      if (row) {
        update({ part: row.code });
        reveal('#drivers-heading');
        announceLine();
      }
      break;
    }
    case 'part':
      update({ part: v });
      announceLine();
      if (matchMedia('(max-width: 900px)').matches) reveal('#evidence');
      break;
    case 'back-parts':
      reveal('.driver[aria-pressed=true]', 'center');
      break;
    case 'trend-part': {
      const code = ledger(db, state).selected;
      const key = { economic: code.economic, programme: code.programme, function: code.division };
      filter = '';
      update({ view: '', focus: key[state.group], metric: state.year > db.current ? 'adjusted' : 'actual' });
      reveal('.bar[aria-pressed=true]', 'center');
      break;
    }
    case 'lines-csv': {
      const { head, lines } = ledgerCsv(db, state, ledger(db, state), sk);
      save(head, lines, 'trnava-' + state.year + '-' + state.step + '-' + t('sk', 'en') + '.csv');
      break;
    }
    case 'documents':
      reportScope = ['BK', 'B', 'K'].includes(state.scope) ? state.scope : 'BK';
      reportMetric = changes() && state.step === 'revision' ? 'adjusted' : 'actual';
      modal(book.reportDialog(db, reportScope, reportMetric));
      break;
    case 'report-metric':
      reportMetric = v;
      updateReport('[data-do="report-metric:' + v + '"]');
      break;
    case 'report-csv': {
      const { head, lines } = evidenceCsv(db, reportScope, sk);
      save(head, lines, 'trnava-2025-' + reportScope + '-' + t('sprava', 'report') + '.csv');
      break;
    }
    case 'inspect':
      target.closest('dialog').close();
      openLedger({
        flow: 'V', group: 'programme', focus: v, scope: reportScope, year: 2025,
        metric: 'actual', step: reportMetric === 'actual' ? 'execution' : 'revision',
      });
      break;
    case 'amounts':
      modal(amounts());
      break;
    case 'chooseYear':
      target.closest('dialog').close();
      update({ year: v });
      $('.openYears')?.focus({ preventScroll: true });
      break;
    case 'shift': {
      const rail = $('#yearRail');
      const step = rail.scrollWidth / db.years.length;
      const count = Math.max(1, Math.floor(rail.clientWidth / step) - 1);
      rail.scrollLeft += (v === 'next' ? 1 : -1) * count * step;
      break;
    }
    case 'year':
      update({ year: v });
      break;
    case 'basis':
      update(v === 'plan' ? { basis: 'plan', metric: 'actual' } : { basis: '' });
      break;
    case 'metric':
      update({ metric: v });
      break;
    case 'flow':
      update({ flow: v, group: v === 'V' ? 'function' : 'economic', focus: '' });
      break;
    case 'group':
      update({ group: v, focus: '' });
      break;
    case 'focus':
      update({ focus: state.focus === v ? '' : v });
      break;
    case 'clear':
      update({ focus: '' });
      break;
    case 'more':
      pageSize = 100;
      drawRows();
      $('.line:nth-of-type(11) button')?.focus();
      break;
    case 'about':
      modal(methodology());
      break;
    case 'audit':
      modal(audit());
      break;
    case 'close':
      target.closest('dialog').close();
      break;
    case 'trend':
      $('.summary').scrollIntoView({ block: 'start' });
      break;
    case 'print':
      window.print();
      break;
    case 'csv':
      download();
      break;
    case 'series':
      seriesCsv();
      break;
    case 'retry':
      location.reload();
      break;
    case 'share': {
      const url = serialize();
      let done = false;
      try {
        await navigator.clipboard.writeText(url);
        done = true;
      } catch {}
      modal(
        '<h2 id="modalHeading">' +
          (done ? t('Odkaz skopírovaný', 'Link copied') : t('Odkaz na výber', 'Selection link')) +
          '</h2><p>' +
          t(
            'Odkaz otvorí zvolené roky, členenie a výber kategórie.',
            'This link includes years, grouping and the selected category.'
          ) +
          '</p><input readonly id="url" aria-label="URL">'
      );
      $('#url').value = url;
      $('#url').select();
      break;
    }
  }
});
root.addEventListener('input', (e) => {
  if (e.target.id === 'filter') {
    filter = e.target.value;
    pageSize = 100;
    drawRows();
  }
});
root.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && e.target.closest('#categories[open]')) {
    $('#categories').open = false;
    $('#categories summary').focus();
    return;
  }
  const bar = e.target.closest('.bar');
  if (
    !bar ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)
  )
    return;
  const available = Array.from(root.querySelectorAll('.bar:enabled'));
  const here = available.indexOf(bar);
  const recorded = available.filter((node) => !node.classList.contains('empty'));
  const dest = {
    ArrowLeft: available[here - 1],
    ArrowRight: available[here + 1],
    Home: recorded[0],
    End: recorded.at(-1),
  }[e.key];
  e.preventDefault();
  dest?.focus({ preventScroll: true });
  centerYear(dest);
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'report-scope') {
    reportScope = e.target.value;
    updateReport('#report-scope');
  }
});
root.addEventListener('change', (e) => {
  const { id, value } = e.target;
  if (['year', 'compare', 'scope'].includes(id)) update({ [id]: value });
  if (id === 'group') update({ group: value, focus: '' });
  if (id === 'sort') {
    sort = value;
    pageSize = 100;
    drawRows();
  }
});
for (const event of ['pointerover', 'focusin'])
  root.addEventListener(event, (e) => {
    const bar = e.target.closest('.bar');
    if (bar) $('#hover').textContent = bar.dataset.legend;
  });
for (const event of ['pointerout', 'focusout'])
  root.addEventListener(event, (e) => {
    if (!e.target.closest('.bar') || !$('#hover')) return;
    $('#hover').textContent =
      state.metric === 'actual'
        ? t('Šrafované · priebežný rok', 'Hatched · year to date')
        : t('Vyber stĺpec roka', 'Select a year');
  });
function initHeight() {
  document.body.dataset.ready = 'true';
  if (parent !== window) {
    let last = 0;
    const send = () => {
      const h = Math.ceil(root.getBoundingClientRect().height);
      if (h !== last) {
        last = h;
        parent.postMessage({ kind: 'lab-height', value: h }, location.origin);
      }
    };
    new ResizeObserver(send).observe(root);
    send();
  }
}
try {
  const res = await fetch('./budget.json');
  if (!res.ok) throw Error('Missing aggregate');
  db = dataset(await res.json());
  state = normalize(db, Object.fromEntries(new URLSearchParams(location.search)));
  if (state.focus) pageSize = 100;
  render();
} catch (e) {
  root.innerHTML =
    '<h1>' +
    t('Údaje sa nenačítali', 'Data unavailable') +
    '</h1><p>' +
    t(
      'Skús načítať súhrn znova alebo navštív mestský portál.',
      'Retry the snapshot or open the municipal feed.'
    ) +
    '</p>' +
    btn('retry', t('Obnoviť', 'Retry')) +
    ' <a href="' +
    source +
    '">Open Data Trnava</a>';
}
initHeight();
