# Hybrid Rule-Based and Machine Learning Log Anomaly Detection for SIEM Systems

Bachelor thesis project: **"Experimental Evaluation of a Hybrid Rule-Based and Machine Learning Approach to Log Anomaly Detection in SIEM Systems"**

Upeka Rathnayaka. Professional Bachelor's Degree in Information Systems, Riga Nordic University, Latvia.
Supervisor: Professor Natalia Zamorskaia.

**Alert viewer (live):** https://upekar.github.io/hybrid-ai-siem-log-anomaly-detection/

**Status:** experiments finished; results frozen. On 2026-12-03 all four notebooks were rerun from scratch in fresh
Colab sessions and reproduced all 17 stored result files. From that date the files in `results/`, `data/splits.csv.gz`,
`rules/rules.md` and the four notebooks are frozen (state of commit `1f8e3ee`) and are not changed any more. Their SHA-256
fingerprints are listed in `notes/test_log.md` (Chat 6, Section F); the freeze rule is decision D44 in `notes/decisions.md`.

---

## 1. What this project does

SIEM (Security Information and Event Management) systems often monitor logs with rules: a message that contains a
known keyword or pattern raises an alert. Such rules find only the problems they describe. This project measures how
many labelled anomalies a keyword-based rule set misses, how many of them an unsupervised machine learning detector
(Isolation Forest) recovers, and whether combining the two improves detection or mainly adds false alarms.

Five detectors are compared on the same labelled system log data:

| Detector | Decision per block |
|---|---|
| Rules | Alert if any event of the block matches one of 9 frozen keyword/pattern rules (`rules/rules.md`) |
| Isolation Forest | Alert if the Isolation Forest anomaly score of the block's event counts is above the threshold learned on the training part |
| Hybrid OR | Alert if the rules **or** Isolation Forest flag the block |
| Hybrid AND | Alert only if **both** flag the block |
| Hybrid score-based | Alert if the combined score (formula in Section 4) is at least 0.84 |

Hypotheses:

- **H1:** Isolation Forest detects labelled anomalies that the rule-based detector misses, so the hybrid detects more
  true anomalies than rule-based detection alone.
- **H2:** At least one hybrid combination strategy achieves a higher F1-score than both rule-based and Isolation Forest
  detection alone.

## 2. Scope

The HDFS_v1 logs record **system failures, not attacks**. The project evaluates a detection mechanism (rules, machine
learning and ways to combine their decisions) of the kind used for log monitoring in SIEM systems. All measured results
(precision, recall, F1-score, false alarms) describe the detection of labelled failures in this dataset only. Whether
similar results would be obtained for attacks or for other log sources was not tested.
**The project does not claim to detect attacks.**

## 3. Data

- Dataset: **Loghub HDFS_v1** (Hadoop Distributed File System logs), Zenodo record 8196385, version v8,
  https://github.com/logpai/loghub. Licence: CC BY 4.0.
- Labelled unit: the **block** (575,061 blocks: 558,223 normal, 16,838 anomalous).
- The raw dataset (1.6 GB log) is **not** stored here. `notebooks/01_data.ipynb` downloads it from Zenodo and checks
  its MD5 checksum. Details and the download date: `data/README.md`; counts: `notes/dataset.md`.
- Dataset reference: Zhu, J., He, S., He, P., Liu, J., Lyu, M. R. *Loghub: A Large Collection of System Log Datasets for
  AI-driven Log Analytics.* IEEE ISSRE, 2023.

## 4. Method in short

- **Splits.** Main split (used for the verdict on the hypotheses): blocks ordered by the time of their first log line;
  the first 70 % are the training period, the last 30 % the test period. Check split: stratified random 70/30 with
  seed 42. All detectors are evaluated on the same test part of each split.
- **Internal fit/validation division for choosing settings.** The training period of the main split was ordered in
  time and divided again: the first 80 % (fit part, 322,033 blocks) and the last 20 % (validation part, 80,509 blocks).
  Candidate settings were trained on the fit part and compared on the validation part, using training labels only.
  The chosen settings were then used unchanged on both splits.
- **Rules** were chosen by looking at the training period only, and frozen (SHA-256 fingerprint) before any test
  result was seen.
- **Isolation Forest** (scikit-learn) uses the count of each of the 29 event types per block. Settings were chosen on
  the training period only (raw counts, contamination 0.0326, other settings at scikit-learn defaults) and run with
  5 random seeds (0-4).
- **Score-based hybrid.** For each block:

  ```
  s_scaled = (s - s_min) / (s_max - s_min), clipped to [0, 1]
  combined = s_scaled + 0.80 x r
  alert if combined >= 0.84
  ```

  where `s` is the Isolation Forest anomaly score of the block (higher = more unusual), `s_min` and `s_max` are the
  lowest and highest score of the training blocks of the same model (same split and seed), and `r` = 1 if any rule
  matched the block, otherwise 0. The bonus (0.80) and the threshold (0.84) were chosen on the validation part above.
  In effect, a block matched by a rule is alerted if `s_scaled >= 0.04`; a block without a rule match only if
  `s_scaled >= 0.84`.
- **Test labels** are used only for evaluation, never to build rules, choose settings or train models.
- Every decision and its reason is listed in `notes/decisions.md`.

## 5. Results (test part of the main split)

Source: `results/metrics.csv`. For the four detectors that use Isolation Forest: mean ± sample standard deviation over
seeds 0-4. The rules are deterministic (one result). Positive class = anomaly. The main test part has 172,519 blocks
(3,723 anomalous, 168,796 normal).

| Detector | Precision | Recall | F1-score | False alarms per 10,000 normal blocks |
|---|---|---|---|---|
| Rules | 1.0000 | 0.7215 | 0.8382 | 0.00 |
| Isolation Forest | 0.5899 ± 0.1989 | 0.5756 ± 0.0001 | 0.5699 ± 0.0933 | 107.24 ± 70.32 |
| Hybrid OR | 0.7007 ± 0.1632 | 0.9992 ± 0.0000 | 0.8153 ± 0.1097 | 107.24 ± 70.32 |
| Hybrid AND | 1.0000 ± 0.0000 | 0.2978 ± 0.0001 | 0.4590 ± 0.0001 | 0.00 ± 0.00 |
| Hybrid score-based | 0.9936 ± 0.0027 | 0.8284 ± 0.1054 | 0.9005 ± 0.0641 | 1.18 ± 0.50 |

- **H1 supported:** in every seed, Isolation Forest catches 1,034 of the 1,037 anomalous test blocks that the rules miss;
  the recall of Hybrid OR is 0.9992 against 0.7215 for the rules. The cost is 510 to 2,677 extra false alarms, depending
  on the seed.
- **H2 supported, by the score-based strategy only:** mean F1 0.9005 against 0.8382 (rules) and 0.5699 (Isolation
  Forest). The result depends on the seed: in one of the five seeds the score-based F1 (0.8191) is below the rules.
- The check split gives the same verdict on both hypotheses. Full results, per-seed tables, limits and the comparison
  with a published Isolation Forest result: `notes/decisions.md` (R4.1-R4.3, V1-V3, D32); error analysis:
  `notes/error_analysis.md`.

## 6. How to run the notebooks

Everything runs in **Google Colab** in the browser; nothing has to be installed. Run the notebooks in this order. Each
one downloads the dataset from Zenodo itself and reads the files it needs from this repository.

| # | Notebook (open in Colab) | What it does | Output files |
|---|---|---|---|
| 1 | [01_data.ipynb](https://colab.research.google.com/github/UpekaR/hybrid-ai-siem-log-anomaly-detection/blob/main/notebooks/01_data.ipynb) | Downloads and checks the dataset, gives every block its start time, makes both splits | `data/splits.csv.gz` |
| 2 | [02_rules.ipynb](https://colab.research.google.com/github/UpekaR/hybrid-ai-siem-log-anomaly-detection/blob/main/notebooks/02_rules.ipynb) | Applies the frozen rules and evaluates them | `results/rules_predictions.csv`, `results/figures/rules_firing_test.png` |
| 3 | [03_isolation_forest.ipynb](https://colab.research.google.com/github/UpekaR/hybrid-ai-siem-log-anomaly-detection/blob/main/notebooks/03_isolation_forest.ipynb) | Chooses the Isolation Forest settings on the training period, trains with seeds 0-4, evaluates | `results/if_predictions_seed0.csv` ... `seed4.csv`, `results/figures/if_validation_f1.png` |
| 4 | [04_hybrid_evaluation.ipynb](https://colab.research.google.com/github/UpekaR/hybrid-ai-siem-log-anomaly-detection/blob/main/notebooks/04_hybrid_evaluation.ipynb) | Re-checks notebooks 2 and 3, builds the three hybrids, evaluates all five detectors, error analysis, viewer data | `results/metrics.csv`, `results/alerts.json`, `results/figures/*.png` |

Steps for each notebook:

1. Open it with the link above.
2. Choose **Runtime → Run all**. The first cell prints the versions of Python and the libraries.
3. When the last cell has finished, the output files are in the Colab file panel (folder icon on the left):
   `output/data/` for notebook 1 (it also downloads the file to your computer), `results/` for notebooks 2-4.

Notes:

- The original results were made with Python 3.13.18, pandas 2.2.3, numpy 2.4.6, scikit-learn 1.6.1 and
  matplotlib 3.10.0. Other versions may give slightly different numbers, mainly for Isolation Forest.
- Random steps use fixed seeds (check split: 42; Isolation Forest: 0-4), so a rerun gives the same results.
- Notebook 4 stops with an error if the rules or Isolation Forest do not reproduce the predictions stored in `results/`.
- **Reproducibility check (2026-12-03):** all four notebooks were rerun in fresh Colab sessions. All 17 result files
  matched the stored files: 16 byte for byte, and `results/alerts.json` in content (only its creation time differs).
  Fingerprints and details: `notes/test_log.md`.

## 7. Alert viewer and cost calculator

https://upekar.github.io/hybrid-ai-siem-log-anomaly-detection/

- Choose one of the five detectors and one of the two splits; see the metrics table, the confusion matrix and the list
  of alerts on the test part with block ID, true label, the reason for the alert (rule name, Isolation Forest score or
  both) and example log lines.
- The metrics table shows the mean over five seeds; the alert list shows **seed 0 only**, as the page states.
- **Cost calculator:** enter the cost of a missed problem and the cost of a false alarm (for example in minutes of
  analyst work). For every detector the page computes missed problems × cost of a miss + false alarms × cost of a
  false alarm and highlights the cheapest. You can also load a metrics file in the same CSV format from your own
  computer; it is read in the browser and never uploaded.
- The viewer is plain HTML, CSS and JavaScript (`index.html`, `app.js`, `style.css`). It runs no detection, only reads
  `results/metrics.csv` and `results/alerts.json`, and sends no data anywhere.
- Light and dark mode: the page follows the colour setting of the computer or phone; a button in the header switches
  between the two. The choice is stored only in the user's own browser and changes colours, not data.
- To open it locally, start a small web server in the repository folder (browsers block opening the data files
  directly from disk): `python -m http.server`, then open http://localhost:8000.
- Tested on 2026-12-03 in Chrome, Edge and Firefox on a computer and in Safari on an iPhone. On a phone the alert list
  must be scrolled sideways to see all columns.

## 8. Repository structure

```
README.md                 this file
index.html, app.js, style.css   alert viewer (GitHub Pages, branch main, root folder)
notebooks/                01_data, 02_rules, 03_isolation_forest, 04_hybrid_evaluation (.ipynb)
data/README.md            dataset source, version, URL, download date
data/splits.csv.gz        main and check split for every block (made by notebook 1)
rules/rules.md            the 9 frozen rules and the reason for each
results/                  predictions, metrics.csv, alerts.json, figures/ (frozen)
notes/dataset.md          labelled unit and block counts
notes/decisions.md        every design decision with its reason, and the results
notes/error_analysis.md   false alarms and missed blocks with their event templates
notes/test_log.md         all checks and their outcomes
```

No file in the repository is larger than 20 MB (largest: 14.8 MB).
