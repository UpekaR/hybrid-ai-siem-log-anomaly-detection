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
| B6 | Light / dark mode on the live site | Author | Pass |


## Chat 6 - Test and freeze (2026-12-03)

Tested state: branch `main`, commit `1f8e3ee8da20dd6a65bafe294e04a5fb8d2b4ea2` (unchanged during all Chat 6 tests).
Procedure and acceptance rule: `notes/decisions.md`, D41-D42. Times in UTC.

### A. Fresh reruns of the notebooks (Google Colab, by the author)

Each notebook was opened directly from GitHub, the runtime was deleted (Runtime -> Disconnect and delete runtime) and
Runtime -> Run all was used. Each notebook was run once.

| # | Check | Expected | Result |
|---|---|---|---|
| N1 | `notebooks/01_data.ipynb` - run completes | no error; 575,061 rows written, read-back check OK | Pass (2026-12-03) |
| N2 | `notebooks/02_rules.ipynb` - run completes; rule fingerprint (Cell 8) | `06e62329...0905`, "identical to the frozen rule set" | Pass (finished 2026-12-02 23:46 UTC) |
| N3 | `notebooks/03_isolation_forest.ipynb` - run completes; settings choice (Cell 9) | same 12-row validation table as R3.1; chosen `raw`, contamination 0.0326, mean F1 0.6012 (sd 0.0834) | Pass (finished 2026-12-03 00:01 UTC); flagged blocks per seed equal R3.2 |
| N4 | `notebooks/04_hybrid_evaluation.ipynb` - run completes; built-in reproduction checks (Cells 7-8); choice of bonus/threshold (Cell 10) | rules and Isolation Forest identical to stored predictions (max score difference 0.000000); bonus 0.80, threshold 0.84, mean F1 0.8234 (sd 0.0091) | Pass (finished 2026-12-03 03:04 UTC); alert counts (Cell 25) equal D34 |
| N5 | Environment (Cell 1 of each notebook) | same versions as Chats 1-5 | Pass: Python 3.13.18, pandas 2.2.3, numpy 2.4.6, scikit-learn 1.6.1, matplotlib 3.10.0 |

### B. Rerun files compared with the stored files (comparison cell, D41)

IDENTICAL = same SHA-256 (byte for byte). SAME CONTENT = only the stored creation time differs (D42).

| # | File | Made by | Bytes (new = stored) | Result |
|---|---|---|---|---|
| C1 | `data/splits.csv.gz` | 01 | 8,987,625 | IDENTICAL |
| C2 | `results/rules_predictions.csv` | 02 | 12,105,285 | IDENTICAL |
| C3 | `results/figures/rules_firing_test.png` | 02 | 91,487 | IDENTICAL |
| C4 | `results/if_predictions_seed0.csv` | 03 | 14,792,512 | IDENTICAL |
| C5 | `results/if_predictions_seed1.csv` | 03 | 14,780,880 | IDENTICAL |
| C6 | `results/if_predictions_seed2.csv` | 03 | 14,793,535 | IDENTICAL |
| C7 | `results/if_predictions_seed3.csv` | 03 | 14,793,112 | IDENTICAL |
| C8 | `results/if_predictions_seed4.csv` | 03 | 14,774,495 | IDENTICAL |
| C9 | `results/figures/if_validation_f1.png` | 03 | 78,173 | IDENTICAL |
| C10 | `results/metrics.csv` | 04 | 1,951 | IDENTICAL |
| C11 | `results/alerts.json` | 04 | 8,855,482 | SAME CONTENT: only `meta.created_utc` differs (stored 2026-12-01 04:14 UTC, rerun 2026-12-03 03:04 UTC; rerun SHA-256 `f55d666994fcbfd264669579f76f8267dd3c243a9f6e5c89912d81b83faf4547`). Stored file kept (D43). |
| C12 | `results/figures/hybrid_score_validation_f1.png` | 04 | 69,796 | IDENTICAL |
| C13 | `results/figures/cm_main_rules.png` | 04 | 46,954 | IDENTICAL |
| C14 | `results/figures/cm_main_isolation_forest.png` | 04 | 54,686 | IDENTICAL |
| C15 | `results/figures/cm_main_hybrid_or.png` | 04 | 54,137 | IDENTICAL |
| C16 | `results/figures/cm_main_hybrid_and.png` | 04 | 50,964 | IDENTICAL |
| C17 | `results/figures/cm_main_hybrid_score.png` | 04 | 59,392 | IDENTICAL |

**Outcome: 17 of 17 files match the stored files (16 identical, 1 same content).** The fingerprints printed in Colab were
also checked by Claude against a copy of the repository at commit `1f8e3ee`: all equal.

### C. Live site serves the verified files (by the author, Chrome console, 2026-12-03)

| # | Test | Expected | Result |
|---|---|---|---|
| V0 | SHA-256 of `index.html`, `app.js`, `style.css`, `results/metrics.csv`, `results/alerts.json` downloaded from https://upekar.github.io/hybrid-ai-siem-log-anomaly-detection/ | equal to the repository files (6,325 / 26,421 / 6,790 / 1,951 / 8,855,482 bytes) | Pass: 5 of 5 MATCH |

### D. Viewer and cost calculator in four browser environments (by the author, 2026-12-03)

Environments: Chrome, Edge and Firefox on a computer; Safari on an iPhone. Engines covered: Chromium (Chrome, Edge),
Gecko (Firefox), WebKit (Safari).

| # | Test | Expected | Chrome | Edge | Firefox | iPhone Safari |
|---|---|---|---|---|---|---|
| V1 | Page loads; scope note | Scope box visible, failures-not-attacks sentence in bold | Pass | Pass | Pass | Pass |
| V2 | Metrics table | 10 rows; e.g. Hybrid score-based / main F1 0.900523 ± 0.064146 | Pass | Pass | Pass | Pass |
| V3 | Hybrid score-based, main | seed-0 TP 3,371, FP 24; mean TP 3084.2 ± 392.5, FP 20.0 ± 8.4; 3,395 alerts | Pass | Pass | Pass | Pass |
| V4 | Filter "false alarms only" | 24 alerts | Pass | Pass | Pass | Pass |
| V5 | Click / tap an alert row | events with templates and example log lines | Pass | Pass | Pass | Pass |
| V6 | Isolation Forest, check; paging | seed-0 TP 3,101, FP 1,381; 4,482 alerts; Next / Previous work | Pass | Pass | Pass | Pass |
| V7 | Calculator 60 / 5 | main: Hybrid OR 9,231; check: Hybrid OR 10,200 | Pass | Pass | Pass | Pass |
| V8 | Calculator 1 / 19, then 1 / 20 | main: Hybrid score-based 1,018.8, then rules 1,037 | Pass | Pass | Pass | Pass |
| V9 | Load a CSV without the required columns | error message; previous totals kept | Pass | Pass | Pass | Pass |
| V10 | Load a copy of `results/metrics.csv`; reset button | same totals; file name shown; reset returns to the site file | Pass | Pass | Pass | Pass |
| V11 | Cost -5 | "Please enter both costs as numbers of 0 or more." | Pass | Pass | Pass | Pass |
| V12 | Dark mode, then reload | colours switch; choice remembered | Pass | Pass | Pass | Pass |
| P1 | Page fits the phone screen | text fits the width; wide tables scroll inside their box | - | - | - | Pass with observation: the alert table must be scrolled sideways to see all columns (by design, D46) |

### E. File sizes (by Claude, copy of the repository at commit `1f8e3ee`)

| # | Test | Expected | Result |
|---|---|---|---|
| S1 | Exact size of every file in the repository | every file under 20 MB (20,000,000 bytes) | Pass: 31 files, largest `results/if_predictions_seed2.csv` 14,793,535 bytes (14.79 MB); total 105.06 MB. Units: D45. |

Files added in Chat 6 (`README.md` rewritten, `notes/decisions.md`, `notes/test_log.md`) are text files under 0.1 MB, so
S1 stays valid after the upload.

### F. Frozen files (D44)

Frozen on 2026-12-03, at commit `1f8e3ee8da20dd6a65bafe294e04a5fb8d2b4ea2`. These 22 files must not change. Their
SHA-256 fingerprints are listed below in the format of the `sha256sum` tool, so anyone can check them: in a copy of
the repository, save the list as a file and run `sha256sum -c` on it (every line must say `OK`).

```
1a0828a453abd649fb7a156161f600ad49edb8a8a20aea8cd245b823c679fbf7  data/splits.csv.gz
7fa7bcc548f582046a8987f5e1f463b4f3260af28680b2fa06bbd364ddca6dbe  rules/rules.md
989e717cfaa1579c15457d18a927474bd93bf904980aaa6df5d6ba7624210283  notebooks/01_data.ipynb
b8eb09f12cf490c4ed5c661f00dbe0987e49052b51fccfe1fb7ada1488f9fd37  notebooks/02_rules.ipynb
3ab7f5424e9c227d38bf4b56101214948ae56d1a4675b74a093c0d4a7d50da3a  notebooks/03_isolation_forest.ipynb
dc04776fe501c686c4effbf1f39b22d7eada1fc2bacfdc9f9a65698fcdc8ff64  notebooks/04_hybrid_evaluation.ipynb
72c0cad180bffc2f41664d835923894690e231dbebc9ee0d8e910c5d5d18f409  results/alerts.json
7c525482a6b8179649b2bf4cdb88ebcdf7b1c84485e7fcde8a1ab14a8261cf49  results/figures/cm_main_hybrid_and.png
dc67e1ec398c3cadecdf50fb9c5b442861b822b435e86d18c13b9c228b95ef1b  results/figures/cm_main_hybrid_or.png
7a85b199f24c8bc4058db435ef498ee3ae6800d76499d75bd209498931036f49  results/figures/cm_main_hybrid_score.png
ad9f1203a2a825539d8002cebbb12aab317c7b5e2733981b073fe799e243f39b  results/figures/cm_main_isolation_forest.png
c7b0425bacb201c6aafb1a86f593441761e49ea9f75acab530c29512a6cb9252  results/figures/cm_main_rules.png
273745a43e60805caa3b9432cb5f6a089423ef3377a8245bb38bd57f6fce58d6  results/figures/hybrid_score_validation_f1.png
1cbe00b3a66c9e87c4be99d0d9eb2ee12f5b45446618e7581b5156ed2763a3ac  results/figures/if_validation_f1.png
14e417b6ba91ec9da35e68d685048908917698ea22a1ebe3d8553e6a6fb9161a  results/figures/rules_firing_test.png
e01ce7f240bc0fcf776de3abf1067cb9e3dccf47fcf909247d833c5e658e5755  results/if_predictions_seed0.csv
a68b63d49579e285bace9cee89149c3342b4015744891d4e258709e75b87fce3  results/if_predictions_seed1.csv
4ff6d2231b4b1c10efa12ff44cabdc4d86f70aba3115db398d03c60e89102359  results/if_predictions_seed2.csv
c026c9f295d7787b065e4515f012d13884d200dbda14fe8625315fdf1f57abfb  results/if_predictions_seed3.csv
6f5b624e45300fe6d9895cd9e83ab97fc5e4a6b73c1f212d1871813f63459a92  results/if_predictions_seed4.csv
a4950fee12b955f5db18315cd16aaddbf194ed37443381183e8f9f2bbee767c2  results/metrics.csv
d67539e8c34e6c262afaf37d643e7d45bab31385de407a09b1ba2d4050d90d36  results/rules_predictions.csv
```

Check by Claude on 2026-12-03: `sha256sum -c` on a copy of the repository at commit `1f8e3ee`: 22 of 22 OK.
The rerun results of Section B were made from the notebooks listed here and match the result files listed here.

### G. Outcome of Chat 6

- All four notebooks reproduce the stored results in fresh sessions (N1-N5, C1-C17).
- The live viewer serves the verified files (V0) and works in Chrome, Edge, Firefox and iPhone Safari (V1-V12, P1).
- Every file in the repository is under 20 MB (S1).
- From 2026-12-03 the files in Section F are frozen.
