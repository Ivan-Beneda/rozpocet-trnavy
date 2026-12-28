import { report } from './labels.js';

// Whole euros transcribed from the 2025 municipal assessment, checked 2026-12-28.
// Each published total is independent of its two rounded subtotals. Order is
// approved, revised, actual. See tests/report_check.py for the document check.
export const reportSha = '5172089eb859deeb23fccef9253cc22ba30e1b1eb8a39499c8fe06c900948f36';
export const programmes = [
  [
    'transport',
    90,
    [11707198, 14235527, 12635963],
    [6414500, 7116559, 7073250],
    [5292698, 7118968, 5562713],
  ],
  [
    'environment',
    113,
    [9439277, 4309016, 3836377],
    [2185300, 2596920, 2511071],
    [7253977, 1712096, 1325306],
  ],
  [
    'waste',
    132,
    [7395610, 6606006, 6258261],
    [5408672, 5267034, 5113041],
    [1986938, 1338972, 1145221],
  ],
  [
    'internal',
    138,
    [13095912, 15973404, 15356702],
    [12593912, 13766387, 13173950],
    [502000, 2207017, 2182752],
  ],
  [
    'police',
    161,
    [6903386, 7938912, 5400559],
    [3336000, 3702879, 3611994],
    [3567386, 4236032, 1788565],
  ],
  [
    'municipal',
    166,
    [9983852, 11900386, 8884059],
    [2952774, 3299176, 3282147],
    [7031078, 8601210, 5601912],
  ],
  ['promotion', 184, [1131390, 1183820, 1152046], [1125390, 1174620, 1146142], [6000, 9200, 5904]],
  [
    'social',
    197,
    [7410600, 8239196, 7967942],
    [7185200, 8011921, 7827819],
    [225400, 227275, 140123],
  ],
  [
    'education',
    215,
    [32462394, 43696561, 41595999],
    [28817043, 39659617, 38511011],
    [3645351, 4036944, 3084988],
  ],
  [
    'youthculture',
    234,
    [4901520, 5201878, 5178555],
    [4530820, 4556801, 4535025],
    [370700, 645077, 643530],
  ],
];

export const wholeEuros = (cents) => {
  if (cents === null) return null;
  const amount = Math.trunc((Math.abs(cents) + 50) / 100);
  return amount && cents < 0 ? -amount : amount;
};

// Matching programme names do not establish matching organisational boundaries.
// Compare only columns with a common denomination, never add these figures to
// the open-data export, and never apportion a city-wide discrepancy to a row.
export function checkProgrammes(data, scope = 'BK') {
  if (!['BK', 'B', 'K'].includes(scope)) return [];
  return programmes.map(([key, page, both, operating, capital], i) => {
    const published = scope === 'BK' ? both : scope === 'B' ? operating : capital;
    const rows = data.rows.filter(
      (r) => r[0] === 2025 && r[1] === 'V' && scope.includes(r[2]) && r[5] === key
    );
    const feed = [6, 7, 8].map((col) =>
      rows.length ? rows.reduce((n, r) => n + r[col], 0) : null
    );
    const rounded = feed.map(wholeEuros);
    const difference = rounded.map((x, j) => (x === null ? null : x - published[j]));
    return {
      key,
      number: i + 1,
      page,
      scope,
      published,
      feed,
      rounded,
      difference,
      match: difference.every((n) => n === 0),
      url: report.split('#')[0] + '#page=' + page,
    };
  });
}
