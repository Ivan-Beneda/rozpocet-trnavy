import { metrics, dimensions, scopes, flows, source } from './labels.js';
import { steps } from './model.js';
import { checkProgrammes, reportSha } from './programmes.js';
import { ledger } from './ledger.js';
import { icon } from './art.js';

export const batch = 8;

export function ledgerView({ t, tr, fmt, change, btn, label, integer, date }) {
  const all = () => t('Všetky kategórie', 'All categories');
  const euros = (n) => (n === null ? '—' : integer.format(n) + ' €');
  const signed = (n) => (n === null ? '—' : (n > 0 ? '+' : '') + euros(n));
  const groupName = (s) => (s.focus ? label(s.group, s.focus) : all());
  const subject = (r) => r.scope + ' / ' + (r.division || '–') + ' / ' + r.economic;
  const stepName = (step) => steps[step].map((x) => tr(metrics[x])).join(' → ');
  const shortEvidence = () => t('Programy v správe 2025', '2025 programme report');
  const checked = (b) =>
    b ? t('Zhoda po zaokrúhlení', 'Matches after rounding') : t('Sumy sa líšia', 'Figures differ');
  const scopeHint = () =>
    t(
      'Export obsahuje jednu organizáciu. Rozsah správy môže byť iný. Rozdiel sám osebe nedokazuje chybu.',
      'The feed covers one organisation. The report may cover a different scope. A difference alone does not establish an error.'
    );
  const documentLink = (ref) =>
    `<a href="${ref.url}" target="_blank" rel="noopener">PDF · ${t('s.', 'p.')} ${ref.page}</a>`;
  const title = () => t('Rozklad zmien', 'Budget changes');
  function navigation(active) {
    return `<nav class="finance-nav" aria-label="${t('Pohľad na rozpočet', 'Budget view')}">
    ${btn('dashboard', t('Prehľad', 'Overview'), '', 'aria-pressed="' + !active + '"')}
    ${btn('ledger', title(), '', 'aria-pressed="' + active + '"')}
    ${btn('documents', icon('doc') + shortEvidence(), 'report-jump', 'aria-haspopup="dialog"')}
   </nav>`;
  }

  function collection(db, s, result) {
    const index = { function: 3, economic: 4, programme: 5 }[s.group];
    const available = new Set(
      db.rows
        .filter((r) => r[0] === s.year && r[1] === s.flow && s.scope.includes(r[2]))
        .map((r) => r[index])
    );
    if (s.focus) available.add(s.focus);
    const names = Array.from(available).sort((a, b) =>
      s.group === 'programme'
        ? label(s.group, a).localeCompare(label(s.group, b), 'sk')
        : a.localeCompare(b)
    );
    const buttons = ['', ...names]
      .map((key) =>
        btn(
          'bucket:' + key,
          key ? (s.group === 'programme' ? '' : key + ' · ') + label(s.group, key) : all(),
          '',
          'aria-pressed="' + (s.focus === key) + '"'
        )
      )
      .join('');
    return `<div class="collection">
      <details id="categories"><summary><span class="kicker">${tr(dimensions[s.group])} · ${t('vybrať', 'select')}</span><span>${groupName(s)}</span>${icon('arrow')}</summary>
         <div>${buttons}</div>
      </details>
      <span class="entry-count">${t('Zdrojové riadky', 'Source entries')} <b>${integer.format(result.count)}</b> · ${t('Skupiny', 'Groups')} <b>${result.rows.length}</b></span>
      ${btn('lines-csv', icon('down') + t('Všetky skupiny CSV', 'All groups CSV'), 'download', result.count ? '' : 'disabled')}
     </div>`;
  }

  function amounts(result) {
    const names = Object.keys(metrics);
    const max = Math.max(1, ...names.map((name) => result.totals[name] ?? 0));
    return `<div class="amount-ledger">${names
      .map((key, i) => {
        const n = result.totals[key];
        return `<div class="amount-slot"><span>${tr(metrics[key])}${i === 2 && result.partial ? ' · ' + t('priebežne', 'partial') : ''}</span>
      <strong>${fmt(n)}</strong><svg aria-hidden="true" viewBox="0 0 100 5" preserveAspectRatio="none">
       <rect width="100" height="5" fill="#dfe4f1"/><rect width="${Math.max(0, (100 * n) / max)}" height="5" fill="${['#8294bb', '#a27a45', '#21347b'][i]}"/></svg></div>`;
      })
      .join('')}</div>
   <div class="stage-ledger" role="group" aria-label="${t('Krok porovnania', 'Comparison step')}">${Object.keys(
     steps
   )
     .map((k) =>
       btn(
         'step:' + k,
         `<span>${stepName(k)}</span><b>${change(result.totals[k])}</b>`,
         '',
         'aria-pressed="' +
           (k === result.step) +
           '" aria-controls="drivers" ' +
           (result.totals[k] === null ? 'disabled' : '')
       )
     )
     .join('')}</div>`;
  }

  function equation(result) {
    const pair = (name, n) => `<span>${name} <b>${n}</b></span>`;
    return `<div class="equation-ledger">
    ${pair(t('Zvýšenia', 'Increases'), change(result.higher))}
    ${pair(t('Zníženia', 'Decreases'), change(result.lower))}
    ${pair(t('Čistá zmena', 'Net change'), change(result.totals[result.step]))}
    ${pair(t('Rozdiel pri súčte', 'Sum check'), fmt(result.check))}
  </div>`;
  }

  function proof(s, result) {
    const r = result.selected;
    const cell = (title, n) => `<div><dt>${title}</dt><dd>${n}</dd></div>`;
    return `<section class="evidence" id="evidence" tabindex="-1" aria-labelledby="evidence-title">
     <div class="kicker">${t('Detail skupiny', 'Group detail')} · ${subject(r)}</div>
     <h3 id="evidence-title">${label('economic', r.economic)}</h3>
     <p>${tr(scopes[r.scope])} · ${label('programme', r.programme)}${r.division ? ' · ' + label('function', r.division) : ''}</p>
     <dl>${cell(t('Zdrojové riadky', 'Source entries'), integer.format(r.count))}
       ${Object.keys(metrics)
         .map((name) => cell(tr(metrics[name]), fmt(r[name])))
         .join('')}
       ${cell(t('Zmena v kroku', 'Step change'), change(r[result.step]))}</dl>
     <p class="equates">${fmt(r[result.second])} − ${fmt(r[result.first])} = <b>${change(r[result.step])}</b></p>
     <p class="group-id">${t('Kľúč v CSV', 'CSV key')} · ${r.code}</p>
     <div class="drill">${btn('trend-part', t('Vývoj kategórie', 'Category trend') + icon('arrow'))}
       ${btn('back-parts', t('Späť na skupiny', 'Back to groups'))}</div>
   </section>`;
  }

  function rows(s, result) {
    const { step, rows, selected } = result;
    const max = Math.max(1, Math.abs(rows[0][step]));
    const page = Math.floor(rows.indexOf(selected) / batch);
    const start = page * batch;
    const portion = rows.slice(start, start + batch);
    const desc = (r) => {
      const top =
        s.group === 'economic' && r.flow === 'V'
          ? label('programme', r.programme)
          : label('economic', r.economic);
      const secondary =
        s.group === 'programme' && r.division
          ? label('function', r.division)
          : s.group === 'economic'
            ? tr(scopes[r.scope])
            : label('programme', r.programme);
      return `<span class="driver-name"><b>${top}</b><small>${subject(r)} · ${secondary}</small></span>`;
    };
    const display = portion
      .map((r) => {
        const delta = r[step],
          size = (50 * Math.abs(delta)) / max;
        const bar = `<svg class="swing" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">
     <path d="M0 7H100" stroke="#e1e4ee" stroke-width="1"/>
     <rect x="${delta < 0 ? 50 - size : 50}" y="3" height="8" width="${size}" fill="${delta < 0 ? '#a25222' : '#21347b'}"/>
     <path d="M50 0V14" stroke="#5b6584" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;
        return `<li>${btn('part:' + r.code, desc(r) + bar + `<b class="driver-value">${change(delta)}</b>`, 'driver', 'aria-pressed="' + (r === selected) + '" aria-controls="evidence"')}</li>`;
      })
      .join('');
    const pageBar =
      rows.length <= batch
        ? ''
        : `<div class="ledger-pages">
    ${btn('sheet:prev', t('Predošlé', 'Previous'), '', start === 0 ? 'disabled' : '')}
    <span>${start + 1}–${start + portion.length} / ${rows.length}</span>
    ${btn('sheet:next', t('Ďalšie', 'Next'), '', start + portion.length >= rows.length ? 'disabled' : '')}
   </div>`;
    return `<div class="ledger-grid">
    <section class="drivers" aria-labelledby="drivers-heading">
    <div class="driver-heading"><h3 id="drivers-heading" tabindex="-1">${t('Čo tvorí rozdiel', 'What makes up the change')}</h3>${pageBar}</div>
    <p>${t('Druh / oblasť / podskupina. Zmeny od najväčšej podľa veľkosti, nula v strede.', 'Scope / function / economic group. Ranked by size of change, zero at centre.')}</p>
    <ol start="${start + 1}">${display}</ol>
    </section>
    ${proof(s, result)}
  </div>`;
  }

  function paper(s, result) {
    const title = t(
      'Druh / oblasť / podskupina / program',
      'Scope / function / economic group / programme'
    );
    const amounts = (item) =>
      Object.keys(metrics)
        .map((k) => `<td>${fmt(item[k])}</td>`)
        .join('');
    return `<section class="paper-only"><h3>${groupName(s)} · ${tr(flows[s.flow])} · ${tr(scopes[s.scope])} · ${s.year}</h3>
  <table><caption>${stepName(result.step)} · ${t('Sumy v eurách', 'Amounts in euro')}</caption>
  <thead><tr><th>${title}</th><th>${t('Riadky', 'Entries')}</th>${Object.values(metrics)
    .map((p) => '<th>' + tr(p) + '</th>')
    .join('')}<th>${t('Zmena', 'Change')}</th></tr></thead>
  <tbody>${result.rows.map((r) => `<tr><th scope="row">${subject(r)} · ${label('economic', r.economic)} · ${label('programme', r.programme)}</th><td>${r.count}</td>${amounts(r)}<td>${change(r[result.step])}</td></tr>`).join('')}
   <tr class="paper-total"><th scope="row">${t('Spolu', 'Total')}</th><td>${result.count}</td>${amounts(result.totals)}<td>${change(result.totals[result.step])}</td></tr>
  </tbody></table></section>`;
  }

  function integrity(db, s, result) {
    const ref = result.match;
    const notice = ref
      ? `<section class="programme-ref"><div><b>${t('Program', 'Programme')} ${ref.number} · ${checked(ref.match)}</b> · ${documentLink(ref)} ${btn('documents', t('Overiť sumy', 'Review figures') + icon('arrow'))}</div>
    <p>${t('V správe sú schválené, upravené a skutočné výdavky v celých eurách.', 'The report gives approved, revised and actual amounts in whole euros.')} ${ref.published.map(euros).join(' · ')}. ${scopeHint()}</p></section>`
      : '';
    const auditNote =
      s.year === 2025 && s.flow === 'V' && s.scope.includes('B')
        ? btn(
            'audit',
            icon('info') +
              t(
                'Za celé bežné výdavky mesta uvádza správa o 48 467,07 € viac. Príčina nie je potvrdená.',
                'For total city operating expenditure, the report shows €48,467.07 more. Cause unconfirmed.'
              )
          )
        : '';
    return `<section class="trail">
   ${notice}
   <p>${t('Rozdiely počítame zo súčtov skupín v centoch. Záznamy môžu obsahovať aj nulovú sumu. Čísla nevysvetľujú dôvod zmeny.', 'Differences use group sums in cents. Recorded zeroes are included. Figures cannot explain why a change occurred.')}</p>
   <p>${t('Snímka', 'Snapshot')} ${date(db.asOf)} · <a href="./budget.json" download>${t('Skupiny JSON', 'Groups JSON')}</a> · ${t('SHA-256 vstupu', 'Input SHA-256')} <code>${db.sha256}</code></p>
   ${auditNote}
   </section>`;
  }

  function panel(db, s) {
    const result = ledger(db, s);
    const alert = result.future
      ? t('Plánovaný rok. Skutočnosť ešte nie je dostupná.', 'Plan year. No recorded amounts yet.')
      : result.partial
        ? t(
            'Priebežné údaje ku dňu snímky. Rok ešte nie je uzavretý.',
            'Partial observations at the snapshot date. The year is incomplete.'
          )
        : '';
    return `<article class="ledger" aria-labelledby="ledger-heading">
    <h2 id="ledger-heading" tabindex="-1">${title()} · ${s.year}</h2>
    ${collection(db, s, result)}
    ${alert ? '<p class="ledger-alert">' + alert + '</p>' : ''}
    <div id="drivers">
    ${
      !result.count
        ? `<div class="no-groups"><h3 class="paper-only">${groupName(s)} · ${tr(flows[s.flow])} · ${tr(scopes[s.scope])} · ${s.year}</h3><h3>` +
          t('V tomto výbere chýbajú záznamy', 'No entries for this selection') +
          '</h3><p>' +
          t(
            'Skús iný rok, rozsah alebo kategóriu. Chýbajúca suma nie je nula.',
            'Choose another year, scope or category. Missing amounts are not zero.'
          ) +
          '</p>' +
          btn('bucket:', all() + icon('arrow')) +
          '</div>'
        : amounts(result) + equation(result) + rows(s, result) + paper(s, result)
    }
    </div>
    ${integrity(db, s, result)}
   </article>`;
  }

  function reportContent(db, scope, metric) {
    const rows = checkProgrammes(db, scope);
    const index = Object.keys(metrics).indexOf(metric);
    const matched = rows.filter((r) => r.difference[index] === 0).length;
    const cell = (key, value) => `<td data-label="${key}">${value}</td>`;
    const head = [
      t('Program', 'Programme'),
      t('Export', 'Feed'),
      t('Správa', 'Report'),
      t('Rozdiel', 'Gap'),
      t('Zdroj', 'Source'),
    ];
    return `<div class="report-filter">
    <label for="report-scope">${t('Výdavky', 'Expenditure')}</label>
    <select id="report-scope">${['BK', 'B', 'K'].map((k) => `<option value="${k}" ${k === scope ? 'selected' : ''}>${tr(scopes[k])}</option>`).join('')}</select>
    <div role="group" aria-label="${t('Fáza', 'Measure')}">${Object.entries(metrics)
      .map(([m, name]) =>
        btn('report-metric:' + m, tr(name), '', 'aria-pressed="' + (metric === m) + '"')
      )
      .join('')}</div>
    </div>
    <div class="report-status"><strong role="status">${t('Zhoda po zaokrúhlení', 'Matches after rounding')} · ${matched} / 10</strong>
    <div class="report-exports">${btn('print', icon('print') + t('Tlačiť', 'Print'), 'download')}
    ${btn('report-csv', icon('down') + t('Všetky tri fázy CSV', 'All three measures CSV'), 'download')}</div></div>
    <table class="programme-table"><caption>${tr(metrics[metric])} · ${tr(scopes[scope])} · ${t('Export mínus správa, celé eurá', 'Rounded feed minus report, whole euros')}</caption>
    <thead><tr>${head.map((key) => '<th scope="col">' + key + '</th>').join('')}</tr></thead>
    <tbody>${rows
      .map(
        (ref) => `<tr class="${ref.difference[index] !== 0 ? 'different' : ''}">
      <th scope="row">${btn('inspect:' + ref.key, ref.number + '. ' + label('programme', ref.key) + icon('arrow'))}</th>
      ${cell(head[1], euros(ref.rounded[index]))}
      ${cell(head[2], euros(ref.published[index]))}
      ${cell(head[3], signed(ref.difference[index]))}
      ${cell(head[4], documentLink(ref))}
    </tr>`
      )
      .join('')}</tbody></table>
    <p>${t('Otvor program a pozri si skupiny, ktoré vstupujú do súčtu exportu. Odkazy PDF vedú na príslušné strany správy.', 'Open any programme to inspect the feed groups. Each PDF link points to its page in the report.')}</p>`;
  }
  function paperReport(db, scope, metric) {
    const rows = checkProgrammes(db, scope);
    const i = Object.keys(metrics).indexOf(metric);
    const head = [
      t('Program', 'Programme'),
      t('Export', 'Feed'),
      t('Zaokrúhlene', 'Rounded'),
      t('Správa', 'Report'),
      t('Rozdiel', 'Gap'),
      t('Zdroj', 'Source'),
    ];
    const matched = rows.filter((r) => r.difference[i] === 0).length;
    return `<section class="paper-only" id="report-paper">
      <h2>${t('Rozpočet Trnavy', 'Trnava budget')} · ${shortEvidence()}</h2>
      <h3>${t('Výdavky', 'Expenditure')} · ${tr(scopes[scope])} · ${tr(metrics[metric])}</h3>
      <p>${t('Nezávislé porovnanie', 'Independent comparison')} · ${date(db.asOf)} · ${checked(true)} ${matched} / 10</p>
      <table>
      <caption>${t('Rozdiel v eurách je zaokrúhlený export mínus údaj v správe.', 'The whole-euro gap equals the rounded feed minus the report.')}</caption>
      <thead><tr>${head.map((text) => '<th scope="col">' + text + '</th>').join('')}</tr></thead>
      <tbody>${rows
        .map(
          (ref) => `<tr>
      <th scope="row">${ref.number}. ${label('programme', ref.key)}</th>
      <td>${fmt(ref.feed[i])}</td><td>${euros(ref.rounded[i])}</td>
      <td>${euros(ref.published[i])}</td><td>${signed(ref.difference[i])}</td>
      <td>${documentLink(ref)}</td></tr>`
        )
        .join('')}</tbody></table>
      <p>${scopeHint()}</p>
      <p>${t('Mesto Trnava · spracované údaje', 'City of Trnava · adapted data')} · CC BY 4.0 · ${source}</p>
      <p>${t('Export', 'Feed')} SHA-256 · <code>${db.sha256}</code></p>
      <p>PDF SHA-256 · <code>${reportSha}</code></p>
    </section>`;
  }
  function reportDialog(db, scope, metric) {
    return `<h2 id="modalHeading">${shortEvidence()}</h2>
    <p>${scopeHint()}</p>
    <div id="programme-report">${reportContent(db, scope, metric)}</div>`;
  }
  return { navigation, panel, reportContent, reportDialog, paperReport, title };
}
