# Rozpočet Trnavy

A Slovak and English explorer for the City of Trnava's programme budget. Compare operating and capital flows, inspect economic subgroups and follow a single programme over time. Python prepares an aggregate small enough to run entirely in the browser.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=rozpocet-trnavy&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=rozpocet-trnavy) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![2025 transport spending and the eight groups behind the change](docs/preview.webp)

## Try it

Choose a year, change the baseline and select a category. The chart follows that category across all 20 years. Export the trend beside the chart, or export the filtered categories beside the table. The share action saves the analytical selection in a URL. The print layout fits the default 2025 view on A4 landscape.

## From the programme to the numbers

Open [Budget changes · Transport](https://ivan-beneda.vezen.chatgpt.site/play/rozpocet-trnavy/?lang=en&view=changes&year=2025&group=programme&focus=transport) or the [Slovak walkthrough](docs/rozklad.md). In 2025, the transport programme has 174 source entries grouped into eight rows. Which comparison you choose matters.

| Comparison | Start | End | Difference |
| --- | ---: | ---: | ---: |
| Approved → Revised | €11,707,198.00 | €14,235,526.85 | +€2,528,328.85 |
| Revised → Actual | €14,235,526.85 | €12,635,963.00 | −€1,599,563.85 |
| Approved → Actual | €11,707,198.00 | €12,635,963.00 | +€928,765.00 |

Choose **Revised → Actual** and open capital subgroup 710. Its 76 entries account for −€1,556,255.45 of the change. The detail shows the two amounts and the subtraction. Use **All groups CSV** to locate `V/K/04/710/transport`. **Share** keeps the selected group and step in the URL. **Category trend** returns to the selected programme across years.

[The calculation](web/ledger.js) uses integer cents and checks that increases plus decreases equal the change of totals. The groups are ranked by absolute change on one scale across all pages. The centre line denotes zero and the signed values remain visible. Missing entries, recorded zeroes, partial observations and future plans have separate states. Future years only support approved versus revised. Print and CSV include every matching group even when the screen shows eight at a time.

[![Programme history](docs/transport.webp)](docs/transport.webp)

## Checking the 2025 assessment

Open **2025 programme report** and switch between operating, capital and their published total. The table compares each of ten programmes at the selected measure. Choosing a programme opens its contributing groups. **Print** includes the selected comparison with the input in cents, the rounded amounts and the relevant PDF pages. **All three measures CSV** exports 30 rows for that scope with both source digests and a note on coverage.

![An independent check of 2025 observed amounts against ten PDF pages](docs/report.webp)

The [city’s index](https://www.trnava.sk/stranka/zaverecny-ucet-mesta) links the [2025 assessment](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=90). The visible title and resolution 1008/2026 on pages 1–2 identify the document. Its PDF metadata retains the word *Návrh*. The source for this comparison is the specific 244-page file referenced by the city, checked on 28 December 2026. SHA-256 `5172089eb859deeb23fccef9253cc22ba30e1b1eb8a39499c8fe06c900948f36`.

[The reference table](web/programmes.js) holds 90 whole-euro values transcribed from pages 90, 113, 132, 138, 161, 166, 184, 197, 215 and 234. Round the selected feed **after** summing. The combined column uses each published total directly. On [page 132](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=132), the waste row gives €6,258,261 in actual expenses. Summing the rounded operating and capital figures would give €6,258,262. The feed totals €6,216,308.12. Its rounded difference from the published total is −€41,953.

Five programmes agree in all three measures for combined expenditure and eight for capital alone. The export covers one organisation. The report may cover more. The figures alone cannot establish the reason for a gap. These programme comparisons are independent of the city-only check on page 35.

<table><tr><td><img width="285" src="docs/phone.webp" alt="The three transport steps at phone width"></td><td><img width="285" src="docs/detail.webp" alt="English detail and stable group key"></td></tr></table>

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
node --test tests/*.test.mjs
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

On 29 December 2026 a print check caught a table that looked correct but had no header structure in tagged PDF. The report now prints inside its open dialog. In Edge, the Slovak and English PDFs each retained six column headers, ten row headers, fifty data cells and ten links on one landscape A4 page. The tests repeat the export at 1280 and 320 CSS pixels and simulate cancelling a preview. They check that focus returns to Print and that Escape or the close button returns to the launcher. Touch was emulated. A physical printer and screen reader were outside this check.

### Checking the document

The optional [document check](tests/report_check.py) needs Node.js and Python with `pypdf` (tested with 6.9.2). Choose a local copy or explicitly fetch the city PDF into memory. The check rejects a changed digest, a shifted page reference or an unexpected programme heading before comparing the numbers.

```sh
python tests/report_check.py --source /path/to/assessment.pdf
python tests/report_check.py --download
```

On 28 December 2026 the added [calculation tests](tests/ledger.test.mjs) covered the 600 combinations of year, direction, scope and requested step, all available categories, report rounding, CSVs, unsafe group data and invalid links. The browser checks also cover touch, keyboard and focus, report drill-down, whole-selection exports, one- and multi-page print, and a failed snapshot followed by retry. The optional `QA_BASE` accepts only an existing local server at `http://127.0.0.1:PORT/play/rozpocet-trnavy/`. The app has no new storage, accounts or tracking.

## Design and type

The palette and typography refer to the [City of Trnava design manual, pp. 14–19](https://www.trnava.sk/content/files/podstr/Dizajn_Manual_TT_2025.pdf#page=14), consulted on 12 December 2026. The interface uses royal blue and gold with original illustrations and navigation. This is an independent portfolio study with no municipal endorsement or official city mark.

Self-hosted [Work Sans](https://fontsource.org/fonts/work-sans) ([SIL OFL](web/Work-Sans-OFL.txt)) and [Source Serif Pro](https://www.npmjs.com/package/@fontsource/source-serif-pro) ([SIL OFL](web/Source-Serif-Pro-OFL.txt)) in Latin and Latin Extended WOFF2 subsets from Fontsource 5.3.1.

## Scope

This is an independent analysis of a single-organisation export. Treat the results as sums of entries in that file. They do not establish the municipality's consolidated balance. The city may revise its feed. Classifications can change, and comparing an incomplete year with a complete one needs care.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
