# Decisions

Each decision states what was decided, why, and where it is implemented. Settings for later notebooks are added in later chats.

## Chat 1 - Data preparation (notebooks/01_data.ipynb, run 2026-11-30)

### D1. Dataset source and integrity check
- **Decision:** Download HDFS_v1.zip from Zenodo record 8196385 (v8) and stop if the MD5 checksum is not `76a24b4d9a6164d543fb275f89773260`.
- **Reason:** The Loghub page links to this record. The checksum proves that the file is the official one and undamaged.
- **Where:** Cells 2-3.

### D2. Label source
- **Decision:** `preprocessed/anomaly_label.csv` is the only label source.
- **Reason:** It has exactly one label per block. The `Label` columns in the traces and matrix files were checked and agree block by block (0 disagreements), so they add nothing.
- **Where:** Cells 4-5.

### D3. Columns that must never be used as features or for rules
- **Decision:** `Label` and `Type` in `Event_traces.csv` and `Event_occurrence_matrix.csv` are never used as features, for rules or for settings.
- **Reason:** `Label` is the ground truth. `Type` is empty for `Success` blocks and filled for `Fail` blocks, so it is tied to the label. Using either would leak the labels. For Isolation Forest only the event counts `E1` ... `E29` are used.
- **Where:** applies to notebooks 02-04.

### D4. Time of a block
- **Decision:** The time of a block is the timestamp of its first log line in `HDFS.log`. Ties (same second) are broken by the line number.
- **Reason:** The preprocessed files have no absolute time (`TimeInterval` starts at 0.0). The raw log is in time order (0 lines out of order), so the line number is a valid tie-breaker.
- **How:** The log is read from the zip line by line (never loaded whole). All block IDs in a line (`blk_` + optional minus + digits) are found; each block keeps its earliest timestamp. All 575,061 labelled blocks received a time.
- **Where:** Cells 6-7.

### D5. Main split (chronological 70/30)
- **Decision:** Order blocks by first time, then first line. The first 70 % (floor of 0.7 x 575,061 = 402,542 blocks) form the training period, the remaining 172,519 the test period. Labels are not used to make this split.
- **Observation:** 17 blocks start in the boundary second (2008-11-11 06:00:46); they are divided by file order. The anomaly share is 3.26 % in the training period and 2.16 % in the test period. This may lower precision on the test period and can make results differ from the check split. To be discussed in Chapter 4.
- **Where:** Cell 8.

### D6. Check split (stratified random 70/30)
- **Decision:** `sklearn.model_selection.train_test_split` with `test_size=0.3`, `stratify=Label`, `random_state=42`.
- **Reason:** Required by the method as a robustness check. Seed 42 is an arbitrary fixed value so the split is the same on every run. Stratification keeps the anomaly share equal (2.93 % in both parts).
- **Where:** Cell 9.

### D7. Derived split file in the repository
- **Decision:** Save the splits as `data/splits.csv.gz` (575,061 rows, 9.0 MB, gzip with fixed header time so the file is reproducible).
- **Reason:** Later notebooks use exactly the same splits without reading the 1.6 GB raw log again. The file is under the 20 MB limit.
- **Where:** Cell 11.

### D8. Rule design must not use published anomaly descriptions
- **Decision:** Rules in Chat 2 are chosen only from the training period, never from published descriptions of the HDFS anomaly types.
- **Reason:** Project method. Note for the limitations section: according to the Loghub HDFS readme, the labels themselves were made by manual labelling with handcrafted rules.

## Chat 2 - Rule-based detector (notebooks/02_rules.ipynb, 2026-11-30)

### D9. Evidence used to choose the rules
- **Decision:** The rules were chosen from Cells 5-7 of `notebooks/02_rules.ipynb` (Part A), which use only the training period of the main split (402,542 blocks: 389,427 normal, 13,115 anomalous). The test part of either split was not looked at.
- **Reason:** Project method: test labels are used only for evaluation (D8).
- **Note (check split):** The rules were chosen once, on the main split's training period, and are applied unchanged to both splits. The check split's test part is a random 30 % of all blocks, so many of its test blocks lie in the main split's training period, which was looked at (as aggregated counts per template) when the rules were chosen. Check-split results for the rules may therefore be optimistic. The verdict on the hypotheses uses the main split, where this overlap does not exist. Cell 11 prints how many check-split test blocks lie in the main training period. To be stated in Chapter 3 and in the limitations.

### D10. Form of a rule and of a block decision
- **Decision:** A rule is a case-insensitive regular expression on the text of an event template, with an optional exclusion pattern. A block is flagged if at least one of its events (count > 0 in `Event_occurrence_matrix.csv`, columns `E1`-`E29` only) has a template matched by any rule. The block decision uses no label and no `Type` column (D3).
- **Reason:** Matches the method ("a block is flagged if any of its events matches any rule") and how SIEM keyword rules work on log messages.
- **Where:** Cells 8-10.

### D11. The rule set (9 rules) and its freeze
- **Decision:** Nine rules, R1_exception ... R9_unusual_block_operation, listed with reasons in `rules/rules.md`. Approved by the author and frozen on 2026-11-30, **before** evaluating either test split. Fingerprint (SHA-256 of the rule definitions): `06e62329fc98bd83aaf8b6482846fff17b64cb95f3cebc3d9951f87eea740905`.
- **Reason:** Freezing before evaluation prevents tuning the rules on test results. Cell 8 recomputes the fingerprint and stops if the code and `rules/rules.md` differ.
- **Where:** `rules/rules.md`; Cell 8.

### D12. R5_error kept despite known false alarms
- **Decision:** Keep R5_error (`error|unexpected`, matches E20).
- **Reason:** E20 occurs in 3,721 of 13,115 anomalous training blocks (28.4 %), the largest coverage of any matched template, and in 219 of 389,427 normal training blocks (0.056 %). It is expected to be the main source of false alarms of the rule set; this is accepted for its anomaly coverage.

### D13. R9 kept with a documented overfitting risk
- **Decision:** Keep R9_unusual_block_operation (`reopen block|changing block file offset`, matches E15, E19).
- **Reason:** Both templates occur in 0 normal training blocks. Risk: the rule rests on only 21 anomalous training blocks (E19 on 2) by per-template sum at the time of the freeze; the exact block count after the run is 20 (Cell 11). Zero false alarms in the training period does not guarantee zero false alarms in the test period. R9's test false alarms are reported separately in the rule firing table (Cell 13).

### D14. Rule ideas that were rejected
- **Decision:** Not used: plain `exception` (would match E4, present in 32.4 % of normal training blocks); `invalid` (matches only "invalidSet" in routine event E23); `delete`/`deleting` (routine events E21, E23); plain `not` (too general); rules on replication events E6, E16, E18, E25; a frequency-based "rare event" rule; an "expected event is missing" rule.
- **Reason:** Details in `rules/rules.md`. The "rare event" rule is a frequency rule, not a keyword or pattern rule on template text. A "missing event" rule cannot be expressed as "any event matches a rule". In the training period, 2,270 of 13,115 anomalous blocks (17.3 %) contain only common events (Cell 7), so no rule of this form can flag them. This is a limitation of the rule-based detector.

### D15. Evaluation of the rules
- **Decision:** The frozen rules are evaluated on the test part of the main split and of the check split: confusion matrix (TP, FP, TN, FN), precision, recall, F1-score, false-positive rate and false alarms per 10,000 normal blocks. Positive class = `Anomaly`. If a value is undefined (division by zero), it is reported as NA. The rules are deterministic, so there is one result per split (no seeds).
- **Where:** Cells 11-13. Results: section "Results of the rule-based detector" below (added from the notebook output).

### D16. Output file results/rules_predictions.csv
- **Decision:** One row per test block and split (2 x 172,519 = 345,038 rows). Columns: `BlockId`, `split` (`main` / `check`), `true_label` (1 = Anomaly, 0 = Normal), `prediction` (1 = flagged, 0 = not flagged), `matched_rules` (rule names separated by `;`, empty if none). Labels are stored as 0/1 to keep the file small (limit 20 MB).
- **Where:** Cell 14. Made by `notebooks/02_rules.ipynb`, run 2026-11-30 06:19 UTC: 345,038 rows, 12.1 MB.
- **Also made:** `results/figures/rules_firing_test.png` (Cell 13, same run).

## Results of the rule-based detector

Source: output of `notebooks/02_rules.ipynb`, run in Google Colab, finished 2026-11-30 06:19 UTC (time printed by Cell 14).
Fingerprint check (Cell 8): `06e62329fc98bd83aaf8b6482846fff17b64cb95f3cebc3d9951f87eea740905`, identical to the frozen rule set.
Rule-to-template mapping (Cell 9): agrees with `rules/rules.md` (15 of 29 templates matched).

### R2.1. Test results (Cells 12 and 15)

Positive class = `Anomaly`. The rules are deterministic, so there is one result per split.

| Split | Test blocks | TP | FP | TN | FN | Precision | Recall | F1 | FPR | False alarms per 10,000 normal |
|---|---|---|---|---|---|---|---|---|---|---|
| main | 172,519 | 2,686 | 0 | 168,796 | 1,037 | 1.0000 | 0.7215 | 0.8382 | 0.000000 | 0.00 |
| check | 172,519 | 3,286 | 67 | 167,401 | 1,765 | 0.9800 | 0.6506 | 0.7820 | 0.000400 | 4.00 |

Confusion matrix, main split, test part:

| | predicted Anomaly | predicted Normal |
|---|---|---|
| true Anomaly | 2,686 (TP) | 1,037 (FN) |
| true Normal | 0 (FP) | 168,796 (TN) |

Confusion matrix, check split, test part:

| | predicted Anomaly | predicted Normal |
|---|---|---|
| true Anomaly | 3,286 (TP) | 1,765 (FN) |
| true Normal | 67 (FP) | 167,401 (TN) |

### R2.2. Rule firing on the test parts (Cell 13; figure `results/figures/rules_firing_test.png`)

`only this rule` = test blocks flagged by this rule and by no other rule. A block can match several rules.

| Rule | Main: flagged | Main: TP | Main: FP | Main: only this rule | Check: flagged | Check: TP | Check: FP | Check: only this rule |
|---|---|---|---|---|---|---|---|---|
| R1_exception | 844 | 844 | 0 | 817 | 937 | 937 | 0 | 919 |
| R2_failed | 1 | 1 | 0 | 0 | 3 | 3 | 0 | 0 |
| R3_timeout | 7 | 7 | 0 | 4 | 14 | 14 | 0 | 13 |
| R4_interrupted | 22 | 22 | 0 | 0 | 11 | 11 | 0 | 0 |
| R5_error | 1,405 | 1,405 | 0 | 1,389 | 1,585 | 1,520 | 65 | 1,568 |
| R6_redundant_request | 261 | 261 | 0 | 249 | 309 | 309 | 0 | 299 |
| R7_not_in_any_file | 6 | 6 | 0 | 6 | 387 | 385 | 2 | 387 |
| R8_empty_packet | 183 | 183 | 0 | 181 | 140 | 140 | 0 | 135 |
| R9_unusual_block_operation | 19 | 19 | 0 | 0 | 8 | 8 | 0 | 0 |

### R2.3. Training period of the main split, for context only (Cell 11)

The rules were chosen on these blocks, so these numbers are optimistic and are not reported as performance.
The whole rule set flags 8,458 of 13,115 anomalous and 234 of 389,427 normal training blocks. Per rule
(normal / anomalous training blocks): R1 0 / 2,464; R2 0 / 8; R3 0 / 39; R4 0 / 24; R5 219 / 3,721; R6 3 / 715;
R7 12 / 1,245; R8 0 / 305; R9 0 / 20.

All blocks (Cell 10, no labels): 11,378 of 575,061 blocks are flagged (= 8,458 + 234 in the main training period
+ 2,686 in the main test period).

### R2.4. Observations (for Chapters 3 and 4)

- **Main split: no false alarms, about a quarter of anomalies missed.** All flagged test blocks are anomalous
  (precision 1.0000). 1,037 of 3,723 anomalous test blocks (27.9 %, computed from Cell 12) are missed.
  All 234 normal blocks that the rules flag in the main split lie in the training period.
- **Check split: 67 false alarms**, from R5_error (65) and R7_not_in_any_file (2), the two rules that already had
  false alarms in the training period (D12). R1-R4, R6, R8, R9 have 0 false alarms on both test parts.
- **R9 (overfitting risk, D13):** no false alarms on either test part (main 19 TP, check 8 TP). It flags no block
  that no other rule flags (`only this rule` = 0 on both splits), so it adds no detections.
- **R2 and R4** also have `only this rule` = 0 on both splits; R3 adds 4 (main) and 13 (check). These rules add
  little beyond the other rules. The rule set stays frozen; this is reported, not acted on.
- **R5_error is the most frequent rule** on both test parts and mostly the only matching rule (1,389 of 1,405 on
  main, 1,568 of 1,585 on check). In the main training period it causes 219 of the 234 false alarms (R6: 3, R7: 12).
- **Check split vs main split:** the check split has lower recall (0.6506 vs 0.7215) and F1 (0.7820 vs 0.8382),
  although 120,843 of its 172,519 test blocks (70.0 %, Cell 11) lie in the main training period that was looked
  at when choosing the rules (D9). The expected optimism did not appear. Over all blocks the rules flag
  11,144 of 16,838 anomalous blocks (66.2 %, computed from Cells 11 and 12: 8,458 + 2,686), close to the check-split
  recall. A possible explanation is that the main test period contains a different mix of anomalies, of which the
  rules catch more. This is an interpretation to discuss in Chapter 4, not a measured result.
- **Limit of the rule form:** in the training period, 2,270 of 13,115 anomalous blocks contain only common
  events (Cell 7). No rule of the form "any event matches" can flag them. These missed blocks are where
  Isolation Forest may add detections (H1). With 0 false alarms on the main test part, any false alarm added by
  a hybrid lowers precision below 1.0000; this makes H2 a demanding test. No verdict on H1 or H2 is made here.
- The test labels were used only in Cells 12-14, after the rule set was frozen.

## Chat 3 - Isolation Forest detector (notebooks/03_isolation_forest.ipynb, run 2026-11-30)

Run in Google Colab, finished 2026-11-30 08:01 UTC (time printed by Cell 14). Environment (Cell 1): Python 3.13.18,
pandas 2.2.3, numpy 2.4.6, scikit-learn 1.6.1, matplotlib 3.10.0 - the same as in Chats 1 and 2.

### D17. Features per block
- **Decision:** The features of a block are the counts of the 29 event types `E1` ... `E29`, read from
  `preprocessed/Event_occurrence_matrix.csv`. Only `BlockId` and `E1`-`E29` are read; `Label` and `Type` are not read (D3).
- **Reason:** The method asks for the count of each event type per block. The matrix already has one row per block for
  the same 575,061 blocks (D2), so no counting from the raw log is needed.
- **Check:** Cell 5 stops if a label-related or other non-feature column (`Label`, `Type`, `y`, `BlockId`, time, split)
  is in the feature list, or if a count is not a whole number >= 0.
- **Where:** Cells 4-5.

### D18. Training without labels, on the whole training part
- **Decision:** Isolation Forest is trained on all blocks of the training part of a split (normal and anomalous),
  without labels. One model per split and seed.
- **Reason:** The method says "train on the training part". Isolation Forest is an unsupervised method; it does not
  need labels and does not need a clean (normal-only) training set.
- **Where:** Cell 11.

### D19. How the settings were chosen (training part of the main split only)
- **Decision:** The training part of the main split was ordered in time (first time, then first line, as in D4/D5) and
  divided again: **fit part** = first 80 % (322,033 blocks, 10,868 anomalous), **validation part** = last 20 %
  (80,509 blocks, 2,247 anomalous; block start times 2008-11-11 03:35:56 to 2008-11-11 06:00:46). Each candidate was
  trained on the fit part without labels and scored on the validation part; the **training labels** of the validation
  part were used to compute F1. Candidates: transform {`raw`, `log1p`} x contamination {0.01, 0.02, 0.03, 0.05, 0.10,
  0.0326}, each with seeds 0-4. 0.0326 is the anomaly share of the main training part (13,115 / 402,542).
- **Selection rule (written in the code before the run):** highest mean F1-score over the 5 seeds; if equal, the
  smaller contamination, then `raw` before `log1p`.
- **Reason:** The method requires settings to be chosen on the training part only. A time-ordered validation part
  imitates the main split (train on the past, test on the later period). Test labels were not used (D8-type rule).
- **Same settings for both splits:** chosen once on the main split and used unchanged on the check split, as for the
  rules (D9). **Note (check split):** the validation part lies inside the main training period; about 70 % of the
  check-split test blocks lie in that period (D9), so some check-split test blocks were among the blocks used to choose
  the settings. Check-split results for Isolation Forest may therefore be slightly optimistic. The verdict on the
  hypotheses uses the main split, where this overlap does not exist.
- **Where:** Cells 7-10. Figure: `results/figures/if_validation_f1.png`.

### D20. Chosen settings and reasons
| Setting | Value | Reason |
|---|---|---|
| Feature transform | `raw` (counts as they are) | Highest mean validation F1. Best `raw` setting 0.6012 vs best `log1p` setting 0.5717 (Cell 9). |
| `contamination` | 0.0326 | Highest mean validation F1 (0.6012, sd 0.0834). Equals the anomaly share of the main training part. **Near tie:** contamination 0.03 gave 0.6009 (sd 0.0832); the difference (0.0003) is far smaller than the seed-to-seed sd, so the two values are equally supported. The selection rule was applied as written; the choice was not revised after seeing test results. |
| `n_estimators` | 100 | scikit-learn default. Not tuned, to keep the grid small; the effect of the seed is measured instead (5 seeds). |
| `max_samples` | `"auto"` (= 256 blocks per tree) | scikit-learn default; the sub-sample size recommended by the authors of Isolation Forest [CITATION NEEDED: Liu, Ting and Zhou (2008), Isolation Forest]. |
| `max_features` | 1.0 (all 29 event columns) | scikit-learn default. |
| `bootstrap` | False | scikit-learn default (each tree draws its sub-sample without replacement). |
| `random_state` | 0, 1, 2, 3, 4 | Required by the method (5 seeds). |
| `n_jobs` | -1 | Uses all processor cores; only affects speed, not the result. |

### D21. Threshold (from contamination)
- **Decision:** A block is flagged if its anomaly score is above the threshold of the trained model. scikit-learn sets
  this threshold on the **training part**: it is the score above which the share `contamination` of the training
  blocks lies (`-model.offset_`). The threshold is fixed before the test part is scored.
- **Note:** Part A fits each (transform, seed) once and tries all contamination values on the same trees, because
  contamination changes only the threshold. Cell 8 checks that this gives exactly the same alerts as scikit-learn's
  `predict()` (printed `True`).
- **Where:** Cells 8, 11.

### D22. Direction of the exported anomaly score
- **Decision:** `anomaly_score = -score_samples(X)`. **Higher = more unusual block.** The value lies between 0 and 1
  and equals the anomaly score s(x, n) of the original Isolation Forest paper [CITATION NEEDED: Liu, Ting and Zhou (2008),
  Isolation Forest]. scikit-learn's own `score_samples` is lower for more unusual blocks, so its sign is flipped.
- **Checks:** Cell 11 stops unless every flagged test block has a higher score than every unflagged one; Cell 14 repeats
  the check after rounding (>=) and checks that all scores lie in [0, 1].
- **Where:** Cells 6, 11, 14.

### D23. Mean and standard deviation over seeds
- **Decision:** For each split, the mean and the **sample** standard deviation (ddof = 1, pandas default) over seeds
  0-4 are reported for precision, recall, F1-score, false-positive rate and false alarms per 10,000 normal blocks.
  Metrics are computed with the same `evaluate()` function as in `notebooks/02_rules.ipynb` (D15); undefined values are NA.
- **Reason:** The sample standard deviation is the usual choice for a small number of repeated runs.
- **Where:** Cells 12-13, 15.

### D24. Output files results/if_predictions_seed0.csv ... seed4.csv
- **Decision:** One file per seed, one row per test block and split (2 x 172,519 = 345,038 rows), in the same row order
  as `results/rules_predictions.csv`. Columns: `BlockId`, `split` (`main` / `check`), `true_label` (1 = Anomaly,
  0 = Normal), `anomaly_score` (rounded to 6 decimals, higher = more unusual), `prediction` (1 = flagged by Isolation
  Forest, 0 = not flagged).
- **Where:** Cell 14. Made by `notebooks/03_isolation_forest.ipynb`, run 2026-11-30, finished 08:01 UTC: each file
  345,038 rows, 14.8 MB (under the 20 MB limit).
- **Also made:** `results/figures/if_validation_f1.png` (Cell 10, same run).

### D25. Left for Chat 4 (author decision, following the work guide)
- The number of anomalous test blocks caught by Isolation Forest but missed by the rules, per seed, is computed in
  Chat 4 together with the hybrid strategies. It can be computed from `results/rules_predictions.csv` and the
  `if_predictions_seed*.csv` files.
- [TODO: comparison with a published Isolation Forest result on HDFS (source and link) - method "Checks"; planned for a
  later chat.]
- No verdict on H1 or H2 is made in Chat 3.

## Results of the Isolation Forest detector

Source: output of `notebooks/03_isolation_forest.ipynb` (Cells 9, 12-15), run in Google Colab, finished
2026-11-30 08:01 UTC.

### R3.1. Choosing the settings - validation part of the main training period (Cell 9)

Mean over seeds 0-4; sorted by mean F1. Not test performance.

| Transform | Contamination | F1 mean | F1 sd | Precision mean | Recall mean | FPR mean | Alerts mean |
|---|---|---|---|---|---|---|---|
| raw | 0.0326 | 0.6012 | 0.0834 | 0.5432 | 0.6760 | 0.016049 | 2775.0 |
| raw | 0.03 | 0.6009 | 0.0832 | 0.5430 | 0.6754 | 0.016049 | 2773.6 |
| log1p | 0.03 | 0.5717 | 0.1606 | 0.4648 | 0.7883 | 0.032338 | 4302.2 |
| log1p | 0.02 | 0.5673 | 0.0922 | 0.5223 | 0.6244 | 0.016049 | 2659.0 |
| log1p | 0.0326 | 0.5322 | 0.1143 | 0.4130 | 0.8251 | 0.040482 | 5022.2 |
| raw | 0.02 | 0.5091 | 0.0795 | 0.5324 | 0.5012 | 0.013156 | 2155.8 |
| log1p | 0.01 | 0.3365 | 0.0890 | 0.9734 | 0.2067 | 0.000187 | 479.0 |
| raw | 0.01 | 0.3364 | 0.0910 | 0.9734 | 0.2068 | 0.000189 | 479.4 |
| log1p | 0.05 | 0.2571 | 0.2030 | 0.1634 | 0.9389 | 0.286696 | 24547.2 |
| raw | 0.05 | 0.2530 | 0.2068 | 0.1612 | 0.9024 | 0.286696 | 24465.2 |
| log1p | 0.1 | 0.1090 | 0.0001 | 0.0578 | 0.9420 | 0.440699 | 36606.6 |
| raw | 0.1 | 0.1087 | 0.0001 | 0.0577 | 0.9400 | 0.440699 | 36602.2 |

### R3.2. Test part, per seed (Cells 12 and 14)

Positive class = `Anomaly`. Settings: `raw`, contamination 0.0326 (D20).

| Split | Seed | TP | FP | TN | FN | Precision | Recall | F1 | FPR | False alarms per 10,000 normal | Flagged blocks |
|---|---|---|---|---|---|---|---|---|---|---|---|
| main | 0 | 2,143 | 2,677 | 166,119 | 1,580 | 0.4446 | 0.5756 | 0.5017 | 0.015859 | 158.59 | 4,820 |
| main | 1 | 2,143 | 2,677 | 166,119 | 1,580 | 0.4446 | 0.5756 | 0.5017 | 0.015859 | 158.59 | 4,820 |
| main | 2 | 2,143 | 510 | 168,286 | 1,580 | 0.8078 | 0.5756 | 0.6722 | 0.003021 | 30.21 | 2,653 |
| main | 3 | 2,142 | 510 | 168,286 | 1,581 | 0.8077 | 0.5753 | 0.6720 | 0.003021 | 30.21 | 2,652 |
| main | 4 | 2,143 | 2,677 | 166,119 | 1,580 | 0.4446 | 0.5756 | 0.5017 | 0.015859 | 158.59 | 4,820 |
| check | 0 | 3,101 | 1,381 | 166,087 | 1,950 | 0.6919 | 0.6139 | 0.6506 | 0.008246 | 82.46 | 4,482 |
| check | 1 | 3,020 | 2,561 | 164,907 | 2,031 | 0.5411 | 0.5979 | 0.5681 | 0.015292 | 152.92 | 5,581 |
| check | 2 | 3,414 | 969 | 166,499 | 1,637 | 0.7789 | 0.6759 | 0.7238 | 0.005786 | 57.86 | 4,383 |
| check | 3 | 3,196 | 2,433 | 165,035 | 1,855 | 0.5678 | 0.6327 | 0.5985 | 0.014528 | 145.28 | 5,629 |
| check | 4 | 3,045 | 2,618 | 164,850 | 2,006 | 0.5377 | 0.6029 | 0.5684 | 0.015633 | 156.33 | 5,663 |

### R3.3. Test part, mean +/- standard deviation over seeds 0-4 (Cells 13 and 15)

| Split | Precision | Recall | F1 | FPR | False alarms per 10,000 normal |
|---|---|---|---|---|---|
| main | 0.5899 +/- 0.1989 | 0.5756 +/- 0.0001 | 0.5699 +/- 0.0933 | 0.010724 +/- 0.007032 | 107.24 +/- 70.32 |
| check | 0.6235 +/- 0.1073 | 0.6247 +/- 0.0316 | 0.6219 +/- 0.0661 | 0.011897 +/- 0.004557 | 118.97 +/- 45.57 |

### R3.4. Observations (for Chapters 3 and 4)

- **Strong effect of the seed on false alarms, main split.** Seeds 0, 1 and 4 give identical results (2,677 false
  alarms); seeds 2 and 3 give 510 false alarms. The difference is 2,167 normal test blocks (computed from Cell 12).
  Recall is almost the same in all seeds (0.5753-0.5756). The seed therefore mainly decides whether a set of about
  2,167 normal test blocks lies above or below the threshold. This explains the large sd of precision (0.1989) and
  F1 (0.0933) on the main split. On the check split no two seeds are identical (F1 from 0.5681 to 0.7238).
- **Interpretation (not yet verified): many blocks share the same score.** Blocks with identical event counts get
  identical scores (example: the first two rows of every output file both have 0.316746, Cell 14). If a large group of
  identical normal blocks lies close to the threshold, a small change of the trees (another seed) moves the whole group
  across it. The validation table points the same way: three different settings have exactly the same mean FPR
  (0.016049), and the two settings with contamination 0.05 have the same mean FPR (0.286696), as do the two with 0.10
  (0.440699). With contamination 0.05 and 0.10, 28.7 % and 44.1 % of normal validation blocks are flagged, far more
  than the contamination value, which fits whole groups of identical blocks crossing the threshold together.
  [TODO: in the error analysis (Chat 4), check whether the 2,167 extra false alarms of seeds 0, 1, 4 share one event
  count pattern.] To be discussed as a limitation of Isolation Forest on count features with many repeated patterns.
- **Near tie in the selection** (D20): contamination 0.0326 and 0.03 are equally supported on the validation part.
  The settings were not changed after the test results were seen; changing them now would tune on test data.
- **Check split vs main split:** mean F1 is higher on the check split (0.6219 vs 0.5699) and the sd is smaller
  (0.0661 vs 0.0933). The check-split result may be slightly optimistic (D19).
- **Context only, no verdict:** on the main test part the rules have F1 0.8382 (R2.1) and Isolation Forest a mean F1 of
  0.5699. Which anomalies Isolation Forest adds beyond the rules, and the verdict on H1 and H2, are Chat 4 (D25).
- The test labels were used only in Cells 12-15, after the settings were fixed in Cell 9.
