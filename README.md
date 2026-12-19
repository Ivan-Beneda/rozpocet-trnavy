# Rozpočet Trnavy

A Slovak and English explorer for the City of Trnava's programme budget. Compare operating and capital flows, inspect economic subgroups and follow a single programme over time. Python prepares an aggregate small enough to run entirely in the browser.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=rozpocet-trnavy&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=rozpocet-trnavy) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![An interactive explorer for Trnava open budget data with reproducible Python aggregation](docs/preview.webp)

## Try it

Choose a year, change the baseline and select a category. The chart follows that category across all 20 years. Export the trend beside the chart, or export the filtered categories beside the table. The share action saves the analytical selection in a URL. The print layout fits the default 2025 view on A4 landscape.

## Comparing spending to plan

Open [Budget vs actual for 2025](https://ivan-beneda.vezen.chatgpt.site/play/rozpocet-trnavy/?lang=en&year=2025&basis=plan). The current operating and capital expenditure view totals €73,171,962.78 against a revised budget of €83,100,176.42. That is 88.1% after rounding, with a signed difference of −€9,928,213.64. This is the aggregate of the selected export. Keep the report discrepancy below in mind.

The **Budget vs actual** table uses the same year for every column. Its horizontal bars start at zero in the middle. Amounts below the revised figure extend left, and amounts above it extend right. Each signed difference is also shown in full. Filtering rescales the bars to the largest absolute difference in the result. Select a row to account for the difference by subgroup. For revenue the next level is the operating, capital or financing scope. Sorting by **Variance** orders by magnitude.

The denominator must be positive for a percentage. A row with a recorded zero still has a euro difference. The table CSV retains both original sums, the signed difference, a percentage to two decimal places when defined, the provisional status and attribution. The chart keeps its separate comparison year. Selecting a different measure or a year beyond the snapshot returns to the year comparison.

## How it works

[aggregate.py](aggregate.py) converts euro values to integer cents via Decimal. It rejects duplicate source identifiers, changed organisation scope, unrecognised classifications and fractional cents. A programme number may change meaning, so an explicit set of source labels controls the programme grouping. Two spelling variants are corrected. Short labels and translations live in [labels.js](web/labels.js).

The input contains 84,152 rows. [The static aggregate](web/budget.json) contains 2,860 groups. In order, each tuple carries fiscal year, direction (P or V), budget type (B, K or F), two-digit functional division, economic subgroup, programme key, approved cents, adjusted cents, recorded cents and source count. No item or action names or original identifiers appear in the web data.

[model.js](web/model.js) sums integer cents. The default omits financial transactions. Missing categories display a dash for the unavailable amount and its share. Change requires records for both years. Sorting by change ranks the largest absolute differences first, then lists categories without both years. Recorded zeros remain visible. CSV leaves unavailable amounts and differences blank. Years beyond the snapshot have no observed totals, and the snapshot year is partial. Inflation is not adjusted for.

## Reading the chart

With a year bar focused, press Left or Right to inspect adjacent years, including years labelled **No items**. Home and End focus the first or last year with an available value. Press Enter to select it. Each column has a target of at least 28 CSS pixels on screen. On narrower screens the current year is brought into view, and the adjacent arrows move the visible time window without changing the selection. On a phone, choose **Years** (**Roky**) under the chart to see the same data in a list with larger touch targets. The current filters remain active. Future years are disabled when looking at recorded rather than planned amounts. The CSV button exports the series.

## Sources and reconciliation

[Mesto Trnava · Programový rozpočet](https://opendata.trnava.sk/sk/dataset/programovy-rozpocet), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Daily JSON endpoint](https://egov.trnava.sk/Default.aspx?NavigationState=778:0::plac1889:_144156_5_8). Retrieved 12 December 2026. Data is grouped, relabelled and translated. Original input SHA-256 `6dc356b4a68a793167894e77b76a002a96755c9b191830a56d9652f4f487cc74`.

[Municipal report, page 35](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=35), checked 12 December 2026. The in-app check keeps city figures separate from budget organisations. The feed agrees to the cent for 2025 operating revenue, capital revenue and capital expenditure. Recorded operating expenditure differs. The feed adds up to €51,791,475.00 and the report gives €51,839,942.07 for the city alone. The €48,467.07 difference has an undetermined cause. Neither figure is overwritten.

The 18 December 2026 review checked scope and column definitions against the [municipal report, pp. 17 and 35](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=17) and the [city annual accounts index](https://www.trnava.sk/stranka/zaverecny-ucet-mesta). The [ONS bar chart guide](https://service-manual.ons.gov.uk/data-visualisation/chart-types/bar-charts) and [axes guidance](https://service-manual.ons.gov.uk/data-visualisation/guidance/axes-and-gridlines) informed the zero baseline. The 12 December input remains unchanged.

## Run locally

Use Python 3.11+ and Node.js 24+. No external packages or keys are required.

```sh
python -m unittest discover -s tests
node --test tests/model.test.mjs
python -m http.server 4183 --bind 127.0.0.1 --directory web
```

Open [Slovak](http://127.0.0.1:4183/) or [English](http://127.0.0.1:4183/?lang=en). The included data is ready to use.

For a matching local copy of the original JSON, run `python aggregate.py --source /path/to/municipal.json --check`. The daily endpoint is mutable and the large source file is excluded. To inspect a newer export separately, use `python aggregate.py --download --as-of YYYY-MM-DD --output work/candidate.json` with its retrieval date. Review new category codes, source scope, known totals, year-specific comparison notes and tests before switching snapshots.

### Optional browser checks

The [Playwright checks](tests/browser.mjs) serve the bundled assets directly from disk and use installed Microsoft Edge. They cover the Slovak and English tables, CSV, A4 print, 288 px width and keyboard navigation. To run them separately, install the test package without saving it to the application dependencies.

```sh
npm install --no-save --package-lock=false --ignore-scripts playwright@1.62.1
node --test tests/browser.mjs
```

The regression cases added on 13 December 2026 use expenditure by programme for 2025 versus 2009, plus recorded zero amounts for revenue subgroup 340 in 2015 versus 2014. They use the existing 12 December snapshot. On 18 December 2026, tests were added for same-year totals across scopes, differences by subgroup, zero denominators, amounts exceeding the plan, CSV, opening a shared selection and the one-page default expenditure comparison on A4 landscape.

## Design and type

The palette and typography refer to the [City of Trnava design manual, pp. 14–19](https://www.trnava.sk/content/files/podstr/Dizajn_Manual_TT_2025.pdf#page=14), consulted on 12 December 2026. The interface uses royal blue and gold with original illustrations and navigation. This is an independent portfolio study with no municipal endorsement or official city mark.

Self-hosted [Work Sans](https://fontsource.org/fonts/work-sans) ([SIL OFL](web/Work-Sans-OFL.txt)) and [Source Serif Pro](https://www.npmjs.com/package/@fontsource/source-serif-pro) ([SIL OFL](web/Source-Serif-Pro-OFL.txt)) in Latin and Latin Extended WOFF2 subsets from Fontsource 5.3.1.

## Scope

This is an independent analysis of a single-organisation export. Treat the results as sums of entries in that file. They do not establish the municipality's consolidated balance. The city may revise its feed. Classifications can change, and comparing an incomplete year with a complete one needs care.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
