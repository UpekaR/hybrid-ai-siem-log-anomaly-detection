# Test log

## Chat 5 - Alert viewer and cost calculator (2026-12-01)

Files tested: `index.html`, `app.js`, `style.css` with `results/metrics.csv` and `results/alerts.json` (made by
`notebooks/04_hybrid_evaluation.ipynb`, 2026-12-01 04:14 UTC).

### A. Automated tests (headless Chrome, local web server, by Claude)

| # | Test | Expected | Result |
|---|---|---|---|
| A1 | Metrics table vs `results/metrics.csv` | all 10 rows, every cell equal to the CSV text (with "± sd" where sd is not NA) | Pass (0 mismatches) |
| A2 | Switch all 5 detectors × 2 splits | mean matrix = metrics.csv; seed-0 matrix = `alert_list_confusion`; alert count = list length; first row = first block of the list | Pass (10 of 10) |
| A3 | Filter "false alarms only", Hybrid score-based, main | 24 shown of 3,395 | Pass |
| A4 | Click an alert row | events with templates and log lines shown | Pass |
| A5 | Calculator, miss 60 / false alarm 5 | main: Hybrid OR cheapest, 9,231 (= 3 × 60 + 1810.2 × 5); check: Hybrid OR, 10,200 | Pass |
| A6 | Calculator, 1 / 1 | main: Hybrid score-based, 658.8 | Pass |
| A7 | Calculator, 1 / 19 and 1 / 20 | main: score-based 1,018.8 → rules 1,037 (cheapest changes) | Pass |
| A8 | Calculator, 1 / 100 | main: rules 1,037 | Pass |
| A9 | Load a copy of metrics.csv (Windows line endings, byte-order mark) | same totals as the repository file; file name shown | Pass |
| A10 | Load a CSV without the required columns | error message, previous data kept | Pass |
| A11 | Scope note visible | yes | Pass |
| A12 | Light / dark mode: system light and system dark, button click, reload | colours switch; choice remembered after reload | Pass |
| A13 | JavaScript errors in the browser console | none | Pass |

### B. Live site check (https://upekar.github.io/hybrid-ai-siem-log-anomaly-detection/)

| # | Test | By | Result |
|---|---|---|---|
| B1 | `index.html`, `app.js`, `style.css`, `results/metrics.csv`, `results/alerts.json` are served; metrics.csv identical to the tested file | Claude (file fetch, 2026-12-01) | Pass |
| B2 | Page loads; detector and split switching updates confusion matrices and alert list | Author, in the browser, 2026-12-01 | Pass |
| B3 | Numbers on the page match `results/metrics.csv` | Author | Pass |
| B4 | Calculator: cheapest detector changes with the costs; loading a local copy of metrics.csv gives the same result | Author | Pass |
| B5 | Scope note visible | Author | Pass |
| B6 | Light / dark mode on the live site | Author | [TODO: check after uploading the updated files] |
