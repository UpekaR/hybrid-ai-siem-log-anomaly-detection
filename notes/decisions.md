# Decisions

Each decision states what was decided, why, and where it is implemented. Decisions D1-D40 were made in Chats 1-5; in Chat 6
(2026-12-03) a **Reason** line was added where it was missing (no decision was changed), and D41-D47 were added.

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
- **Reason:** Required by the method; the verdict on the hypotheses uses this split. All test blocks start after all training
  blocks, so the detectors are built on earlier logs and evaluated on later ones, as a monitoring system would be used.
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
- **Reason:** These are the measures required by the method. NA for undefined values follows the data rule "if a value is
  unknown, write NA, not a guess".
- **Where:** Cells 11-13. Results: section "Results of the rule-based detector" below (added from the notebook output).

### D16. Output file results/rules_predictions.csv
- **Decision:** One row per test block and split (2 x 172,519 = 345,038 rows). Columns: `BlockId`, `split` (`main` / `check`), `true_label` (1 = Anomaly, 0 = Normal), `prediction` (1 = flagged, 0 = not flagged), `matched_rules` (rule names separated by `;`, empty if none). Labels are stored as 0/1 to keep the file small (limit 20 MB).
- **Reason:** Later steps need the decision for every test block, not only the totals: notebook 04 checks its own rule
  decisions against this file (D26), and the results can be verified without rerunning the notebook.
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
- **Reason:** The method requires contamination to be chosen on the training part only. Deriving the threshold from the
  training scores keeps the test part out of the decision rule.
- **Where:** Cells 8, 11.

### D22. Direction of the exported anomaly score
- **Decision:** `anomaly_score = -score_samples(X)`. **Higher = more unusual block.** The value lies between 0 and 1
  and equals the anomaly score s(x, n) of the original Isolation Forest paper [CITATION NEEDED: Liu, Ting and Zhou (2008),
  Isolation Forest]. scikit-learn's own `score_samples` is lower for more unusual blocks, so its sign is flipped.
- **Reason:** A score where higher means more unusual is easier to read in the results, the hybrid formula and the viewer,
  and it matches the definition in the Isolation Forest paper.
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
- **Reason:** The same row order as `results/rules_predictions.csv` lets notebook 04 combine and check the two detectors block by
  block. The score is stored, not only the decision, because the score-based hybrid and the viewer need it. Rounding to
  6 decimals keeps the files smaller; each file stays under the 20 MB limit.
- **Where:** Cell 14. Made by `notebooks/03_isolation_forest.ipynb`, run 2026-11-30, finished 08:01 UTC: each file
  345,038 rows, 14.8 MB (under the 20 MB limit).
- **Also made:** `results/figures/if_validation_f1.png` (Cell 10, same run).

### D25. Left for Chat 4 (author decision, following the work guide)
- The number of anomalous test blocks caught by Isolation Forest but missed by the rules, per seed, is computed in
  Chat 4 together with the hybrid strategies. It can be computed from `results/rules_predictions.csv` and the
  `if_predictions_seed*.csv` files.
- Comparison with a published Isolation Forest result on HDFS (method "Checks"): done in Chat 4, see D32.
- No verdict on H1 or H2 is made in Chat 3.
- **Reason:** These steps need the rules and Isolation Forest together, which the work guide places in Chat 4.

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
  Checked in Chat 4 (error analysis, Q1): yes - the 2,167 extra false alarms are one single exact pattern
  (`E2x1 E5x3 E9x3 E11x3 E22x1 E26x3`) with one shared score (seed 0: 0.6052 vs threshold 0.5987; seed 2: 0.5701 vs 0.5781).
  See `notes/error_analysis.md`, Section 6. To be discussed as a limitation of Isolation Forest on count features with many repeated patterns.
- **Near tie in the selection** (D20): contamination 0.0326 and 0.03 are equally supported on the validation part.
  The settings were not changed after the test results were seen; changing them now would tune on test data.
- **Check split vs main split:** mean F1 is higher on the check split (0.6219 vs 0.5699) and the sd is smaller
  (0.0661 vs 0.0933). The check-split result may be slightly optimistic (D19).
- **Context only, no verdict:** on the main test part the rules have F1 0.8382 (R2.1) and Isolation Forest a mean F1 of
  0.5699. Which anomalies Isolation Forest adds beyond the rules, and the verdict on H1 and H2, are Chat 4 (D25).
- The test labels were used only in Cells 12-15, after the settings were fixed in Cell 9.

## Chat 4 - Hybrid detection and full evaluation (notebooks/04_hybrid_evaluation.ipynb, 2026-11-30)

Developed and run step by step in Google Colab on 2026-11-30; final complete run (Runtime -> Run all, Cells 1-25) finished
2026-12-01 04:14 UTC (time printed by Cell 25). Environment (Cell 1): Python 3.13.18, pandas 2.2.3, numpy 2.4.6,
scikit-learn 1.6.1, matplotlib 3.10.0 - the same as in Chats 1-3. The final run reproduced all earlier outputs of this chat
(the seed-0 counts in D34 equal the seed-0 rows of R4.1).

### D26. Reproduction of the rules and Isolation Forest before building the hybrids
- **Decision:** Notebook 04 applies the frozen rules again and trains Isolation Forest again with the settings of D20
  (raw counts, contamination 0.0326, seeds 0-4), and stops unless both reproduce the saved test predictions exactly.
- **Reason:** The score-based hybrid needs the Isolation Forest scores of the training blocks (for the scaling, D28),
  which were not saved in Chat 3. Re-training also proves that the hybrids are built on exactly the detectors of Chats 2 and 3.
- **Result:** Cell 7: rule predictions and matched rules identical to `results/rules_predictions.csv` for all 172,519 test
  blocks of each split (2,686 flagged on main, 3,353 on check). Cell 8: Isolation Forest predictions identical to
  `results/if_predictions_seed0.csv` ... `seed4.csv` for both splits and all 5 seeds; largest score difference 0.000000.
- **Where:** Cells 6-8. No setting of the rules or of Isolation Forest was changed in Chat 4.

### D27. Combination strategies
- **OR:** alert if the rules or Isolation Forest flag the block. **AND:** alert only if both flag it.
- **Score-based:** combined score = scaled Isolation Forest score (0-1) + bonus if any rule matched; alert if the combined
  score >= threshold. The combined score is rounded to 9 decimals before the comparison (floating-point safety only).
- OR and AND use the Isolation Forest decision of D21 (threshold from contamination); they have no setting of their own.
- **Reason:** These are the three strategies defined by the method. Rounding before the comparison prevents a block from
  falling on the wrong side of the threshold only because of floating-point arithmetic.
- **Where:** Cells 10 and 13.

### D28. Scaling of the Isolation Forest score (score-based hybrid)
- **Decision:** min-max scaling, (score - min) / (max - min), with min and max taken from the **training blocks** of the
  same model (same split and seed); test scores outside that range are clipped to [0, 1].
- **Reason:** The method asks for a score scaled to 0-1. The raw score lies in a narrow band (for example main split,
  seed 0: 0.317488 to 0.791930 on the training part, Cell 8), so without scaling a bonus and a threshold would be hard to
  interpret. Using only training blocks keeps test data out of the setting.
- **Min and max per model (Cell 8, training part):**

| Split | Seed | Training score min | Training score max | IF threshold (D21) |
|---|---|---|---|---|
| main | 0 | 0.317488 | 0.791930 | 0.598742 |
| main | 1 | 0.316897 | 0.808197 | 0.588234 |
| main | 2 | 0.315455 | 0.777043 | 0.578089 |
| main | 3 | 0.315497 | 0.799648 | 0.584908 |
| main | 4 | 0.316746 | 0.790476 | 0.602983 |
| check | 0 | 0.317666 | 0.808718 | 0.589154 |
| check | 1 | 0.320319 | 0.803084 | 0.606151 |
| check | 2 | 0.319782 | 0.801760 | 0.575563 |
| check | 3 | 0.320442 | 0.811248 | 0.589398 |
| check | 4 | 0.319517 | 0.806817 | 0.607088 |

### D29. Choice of the bonus and threshold (training period of the main split only)
- **How:** Same fit/validation division of the main training period as in D19 (fit = first 80 %, 322,033 blocks;
  validation = last 20 %, 80,509 blocks, 2,247 anomalous). Isolation Forest (settings of D20) was trained on the fit part
  for seeds 0-4; validation scores were scaled with the min and max of the fit blocks (as in D28); the frozen rules were
  applied to the validation blocks (they flag 1,302 validation blocks, Cell 12). Grid: bonus 0.00-1.00 in steps of 0.05 (21 values) x threshold 0.00-2.00 in steps of
  0.01 (201 values). F1 on the validation part was computed with the **training labels**. No test block was used.
- **Reason:** The method requires the bonus and threshold to be chosen on the training part only. Using the same fit/validation
  division as for Isolation Forest (D19) keeps the procedure the same for all settings.
- **Selection rule (written in the code before the run):** highest mean F1 over the 5 seeds; if equal, the smaller bonus,
  then the higher threshold.
- **Chosen: bonus = 0.80, threshold = 0.84.** Validation mean F1 0.8234 (sd 0.0091), mean TP 1,612.0, mean FP 56.8 (Cell 10).
- **Meaning:** a block matched by a rule is alerted if its scaled Isolation Forest score is >= 0.04 (threshold - bonus),
  i.e. practically every rule alert is kept; a block without a rule match is alerted only if its scaled score is >= 0.84,
  a much stricter cut than the Isolation Forest decision on its own. The score-based hybrid is therefore "the rules plus
  the most extreme Isolation Forest blocks".
- **Tie:** five settings have exactly the same mean F1 (bonus 0.80, 0.85, 0.90, 0.95, 1.00, all with threshold 0.84). With
  threshold 0.84, every bonus >= 0.80 gives threshold - bonus <= 0.04, so they give the same alerts on the validation part.
  The selection rule chose the smallest bonus (0.80).
- **Same values on both splits**, as for the rules (D9) and Isolation Forest (D19). The check-split note of D19 applies.
- **Optimism of the rules on the validation part:** the rules were chosen with the training labels, which include this
  validation part (D9). On the validation part they have precision 1.0000 and 0 false alarms. This can favour a large
  bonus (trusting every rule match). Whether this carries over is shown by the test results, not assumed.
- **Where:** Cells 9-12. Figure: `results/figures/hybrid_score_validation_f1.png`.

#### Best threshold per bonus, validation part (Cell 10; mean over seeds 0-4)

| Bonus | Best threshold | F1 mean | F1 sd | TP mean | FP mean |
|---|---|---|---|---|---|
| 0.00 | 0.52 | 0.6164 | 0.1308 | 1753.0 | 1893.4 |
| 0.05 | 0.52 | 0.6810 | 0.1578 | 2020.2 | 1893.4 |
| 0.10 | 0.55 | 0.7029 | 0.0685 | 1910.0 | 1256.0 |
| 0.15 | 0.55 | 0.7233 | 0.0642 | 1995.0 | 1256.0 |
| 0.20 | 0.55 | 0.7236 | 0.0643 | 1996.4 | 1256.0 |
| 0.25 | 0.55 | 0.7240 | 0.0641 | 1998.0 | 1256.0 |
| 0.30 | 0.56 | 0.7248 | 0.0639 | 2001.4 | 1256.0 |
| 0.35 | 0.83 | 0.7480 | 0.0782 | 1389.2 | 65.0 |
| 0.40 | 0.84 | 0.7515 | 0.0753 | 1393.6 | 56.8 |
| 0.45 | 0.84 | 0.7819 | 0.0088 | 1478.6 | 56.8 |
| 0.50 | 0.84 | 0.7824 | 0.0086 | 1480.0 | 56.8 |
| 0.55 | 0.84 | 0.7829 | 0.0084 | 1481.6 | 56.8 |
| 0.60 | 0.84 | 0.7840 | 0.0089 | 1485.0 | 56.8 |
| 0.65 | 0.84 | 0.7845 | 0.0092 | 1486.6 | 56.8 |
| 0.70 | 0.83 | 0.8027 | 0.0069 | 1550.0 | 65.0 |
| 0.75 | 0.84 | 0.8043 | 0.0089 | 1549.4 | 56.8 |
| 0.80 | 0.84 | 0.8234 | 0.0091 | 1612.0 | 56.8 |
| 0.85 | 0.84 | 0.8234 | 0.0091 | 1612.0 | 56.8 |
| 0.90 | 0.84 | 0.8234 | 0.0091 | 1612.0 | 56.8 |
| 0.95 | 0.84 | 0.8234 | 0.0091 | 1612.0 | 56.8 |
| 1.00 | 0.84 | 0.8234 | 0.0091 | 1612.0 | 56.8 |

#### All detectors on the validation part - context only, NOT test performance (Cell 10)

| Detector | Precision mean | Recall mean | F1 mean | F1 sd | FP mean |
|---|---|---|---|---|---|
| rules | 1.0000 | 0.5794 | 0.7337 | 0.0000 | 0.0 |
| isolation_forest | 0.5432 | 0.6760 | 0.6012 | 0.0834 | 1256.0 |
| hybrid_or | 0.6269 | 0.9472 | 0.7537 | 0.0610 | 1256.0 |
| hybrid_and | 1.0000 | 0.3082 | 0.4710 | 0.0217 | 0.0 |
| hybrid_score | 0.9665 | 0.7174 | 0.8234 | 0.0091 | 56.8 |

The rules have no seed (sd 0). The Isolation Forest row equals the chosen setting of Chat 3 (R3.1: F1 0.6012), which
confirms that Part B uses the same fit/validation division and models.

### D30. Output file results/metrics.csv
- **Decision:** One row per detector and split (5 x 2 = 10 rows). Columns: `detector`, `split`, `n_seeds`, `seeds`,
  `n_test_blocks`, `n_anomalous`, `n_normal`, then for each of `TP`, `FP`, `TN`, `FN`, `precision`, `recall`, `f1`, `fpr`,
  `false_alarms_per_10k_normal` two columns: the value and `<name>_sd`; finally `bonus` and `threshold` (score-based only).
- **Value columns:** for the four detectors that use Isolation Forest, the **mean over seeds 0-4**; for the rules (deterministic,
  no seed) the single result. **`_sd` columns:** sample standard deviation over the 5 seeds (ddof = 1, as in D23); NA for the rules.
  Undefined values are NA (D15). Counts are rounded to 1 decimal (means of whole numbers), rates to 6, per-10,000 values to 2.
- **Reason:** One table holds every test result that is reported in the thesis and read by the viewer and the cost calculator.
  Value and standard deviation are stored side by side, so "mean +/- sd" can be shown without recomputing anything.
- **Note for the viewer and the thesis:** these are **averages over five seeds**. The alert list in `results/alerts.json` uses
  **seed 0 only** (choice D, fixed before the results). For the IF-based detectors on the main split, seed 0 is one of the three
  seeds with 2,677 Isolation Forest false alarms (R3.2), so its alert list is not the same as the averaged metrics.
- **Where:** Cell 15. Made by `notebooks/04_hybrid_evaluation.ipynb`, run in Google Colab on 2026-11-30.

### D31. Confusion-matrix figures
- **Decision:** `results/figures/cm_main_<detector>.png` for the five detectors on the main split's test part. For the IF-based
  detectors each cell shows the mean +/- sd over seeds 0-4 and the share of its true class; the rules figure shows the single result.
  The figure title states which of the two it is.
- **Reason:** The method asks for the confusion matrix of each detector. Figures are made for the main split because the
  verdict uses the main split; the check-split matrices are in `results/metrics.csv` and in the viewer.
- **Where:** Cell 16.

## Results of Chat 4 - all detectors on the test parts

Source: output of `notebooks/04_hybrid_evaluation.ipynb` (Cells 13-18), run in Google Colab on 2026-11-30.
Positive class = `Anomaly`. Score-based hybrid: bonus 0.80, threshold 0.84 (D29).
The rules and Isolation Forest rows are identical to R2.1 and R3.2/R3.3 (check D26).

### R4.1. Test part, per run (Cells 14, 18)

| Detector | Split | Seed | TP | FP | TN | FN | Precision | Recall | F1 | FPR | False alarms per 10,000 normal |
|---|---|---|---|---|---|---|---|---|---|---|---|
| rules | main | - | 2,686 | 0 | 168,796 | 1,037 | 1.0000 | 0.7215 | 0.8382 | 0.000000 | 0.00 |
| isolation_forest | main | 0 | 2,143 | 2,677 | 166,119 | 1,580 | 0.4446 | 0.5756 | 0.5017 | 0.015859 | 158.59 |
| isolation_forest | main | 1 | 2,143 | 2,677 | 166,119 | 1,580 | 0.4446 | 0.5756 | 0.5017 | 0.015859 | 158.59 |
| isolation_forest | main | 2 | 2,143 | 510 | 168,286 | 1,580 | 0.8078 | 0.5756 | 0.6722 | 0.003021 | 30.21 |
| isolation_forest | main | 3 | 2,142 | 510 | 168,286 | 1,581 | 0.8077 | 0.5753 | 0.6720 | 0.003021 | 30.21 |
| isolation_forest | main | 4 | 2,143 | 2,677 | 166,119 | 1,580 | 0.4446 | 0.5756 | 0.5017 | 0.015859 | 158.59 |
| hybrid_or | main | 0 | 3,720 | 2,677 | 166,119 | 3 | 0.5815 | 0.9992 | 0.7352 | 0.015859 | 158.59 |
| hybrid_or | main | 1 | 3,720 | 2,677 | 166,119 | 3 | 0.5815 | 0.9992 | 0.7352 | 0.015859 | 158.59 |
| hybrid_or | main | 2 | 3,720 | 510 | 168,286 | 3 | 0.8794 | 0.9992 | 0.9355 | 0.003021 | 30.21 |
| hybrid_or | main | 3 | 3,720 | 510 | 168,286 | 3 | 0.8794 | 0.9992 | 0.9355 | 0.003021 | 30.21 |
| hybrid_or | main | 4 | 3,720 | 2,677 | 166,119 | 3 | 0.5815 | 0.9992 | 0.7352 | 0.015859 | 158.59 |
| hybrid_and | main | 0 | 1,109 | 0 | 168,796 | 2,614 | 1.0000 | 0.2979 | 0.4590 | 0.000000 | 0.00 |
| hybrid_and | main | 1 | 1,109 | 0 | 168,796 | 2,614 | 1.0000 | 0.2979 | 0.4590 | 0.000000 | 0.00 |
| hybrid_and | main | 2 | 1,109 | 0 | 168,796 | 2,614 | 1.0000 | 0.2979 | 0.4590 | 0.000000 | 0.00 |
| hybrid_and | main | 3 | 1,108 | 0 | 168,796 | 2,615 | 1.0000 | 0.2976 | 0.4587 | 0.000000 | 0.00 |
| hybrid_and | main | 4 | 1,109 | 0 | 168,796 | 2,614 | 1.0000 | 0.2979 | 0.4590 | 0.000000 | 0.00 |
| hybrid_score | main | 0 | 3,371 | 24 | 168,772 | 352 | 0.9929 | 0.9055 | 0.9472 | 0.000142 | 1.42 |
| hybrid_score | main | 1 | 2,714 | 5 | 168,791 | 1,009 | 0.9982 | 0.7290 | 0.8426 | 0.000030 | 0.30 |
| hybrid_score | main | 2 | 3,367 | 23 | 168,773 | 356 | 0.9932 | 0.9044 | 0.9467 | 0.000136 | 1.36 |
| hybrid_score | main | 3 | 2,599 | 24 | 168,772 | 1,124 | 0.9909 | 0.6981 | 0.8191 | 0.000142 | 1.42 |
| hybrid_score | main | 4 | 3,370 | 24 | 168,772 | 353 | 0.9929 | 0.9052 | 0.9470 | 0.000142 | 1.42 |
| rules | check | - | 3,286 | 67 | 167,401 | 1,765 | 0.9800 | 0.6506 | 0.7820 | 0.000400 | 4.00 |
| isolation_forest | check | 0 | 3,101 | 1,381 | 166,087 | 1,950 | 0.6919 | 0.6139 | 0.6506 | 0.008246 | 82.46 |
| isolation_forest | check | 1 | 3,020 | 2,561 | 164,907 | 2,031 | 0.5411 | 0.5979 | 0.5681 | 0.015292 | 152.92 |
| isolation_forest | check | 2 | 3,414 | 969 | 166,499 | 1,637 | 0.7789 | 0.6759 | 0.7238 | 0.005786 | 57.86 |
| isolation_forest | check | 3 | 3,196 | 2,433 | 165,035 | 1,855 | 0.5678 | 0.6327 | 0.5985 | 0.014528 | 145.28 |
| isolation_forest | check | 4 | 3,045 | 2,618 | 164,850 | 2,006 | 0.5377 | 0.6029 | 0.5684 | 0.015633 | 156.33 |
| hybrid_or | check | 0 | 5,048 | 1,381 | 166,087 | 3 | 0.7852 | 0.9994 | 0.8794 | 0.008246 | 82.46 |
| hybrid_or | check | 1 | 5,048 | 2,619 | 164,849 | 3 | 0.6584 | 0.9994 | 0.7938 | 0.015639 | 156.39 |
| hybrid_or | check | 2 | 5,048 | 969 | 166,499 | 3 | 0.8390 | 0.9994 | 0.9122 | 0.005786 | 57.86 |
| hybrid_or | check | 3 | 5,048 | 2,433 | 165,035 | 3 | 0.6748 | 0.9994 | 0.8056 | 0.014528 | 145.28 |
| hybrid_or | check | 4 | 5,048 | 2,618 | 164,850 | 3 | 0.6585 | 0.9994 | 0.7939 | 0.015633 | 156.33 |
| hybrid_and | check | 0 | 1,339 | 67 | 167,401 | 3,712 | 0.9523 | 0.2651 | 0.4147 | 0.000400 | 4.00 |
| hybrid_and | check | 1 | 1,258 | 9 | 167,459 | 3,793 | 0.9929 | 0.2491 | 0.3982 | 0.000054 | 0.54 |
| hybrid_and | check | 2 | 1,652 | 67 | 167,401 | 3,399 | 0.9610 | 0.3271 | 0.4880 | 0.000400 | 4.00 |
| hybrid_and | check | 3 | 1,434 | 67 | 167,401 | 3,617 | 0.9554 | 0.2839 | 0.4377 | 0.000400 | 4.00 |
| hybrid_and | check | 4 | 1,283 | 67 | 167,401 | 3,768 | 0.9504 | 0.2540 | 0.4009 | 0.000400 | 4.00 |
| hybrid_score | check | 0 | 3,592 | 231 | 167,237 | 1,459 | 0.9396 | 0.7111 | 0.8096 | 0.001379 | 13.79 |
| hybrid_score | check | 1 | 4,496 | 226 | 167,242 | 555 | 0.9521 | 0.8901 | 0.9201 | 0.001350 | 13.50 |
| hybrid_score | check | 2 | 4,451 | 213 | 167,255 | 600 | 0.9543 | 0.8812 | 0.9163 | 0.001272 | 12.72 |
| hybrid_score | check | 3 | 3,584 | 227 | 167,241 | 1,467 | 0.9404 | 0.7096 | 0.8088 | 0.001355 | 13.55 |
| hybrid_score | check | 4 | 3,418 | 118 | 167,350 | 1,633 | 0.9666 | 0.6767 | 0.7961 | 0.000705 | 7.05 |

### R4.2. Test part - content of results/metrics.csv (mean +/- sd over seeds 0-4; rules: single value) (Cells 15, 18)

| Detector | Split | Precision | Recall | F1 | FPR | False alarms per 10,000 normal | TP | FP | FN |
|---|---|---|---|---|---|---|---|---|---|
| rules | main | 1.0000 | 0.7215 | 0.8382 | 0.000000 | 0.00 | 2686.0 | 0.0 | 1037.0 |
| isolation_forest | main | 0.5899 +/- 0.1989 | 0.5756 +/- 0.0001 | 0.5699 +/- 0.0933 | 0.010724 +/- 0.007032 | 107.24 +/- 70.32 | 2142.8 +/- 0.4 | 1810.2 +/- 1186.9 | 1580.2 +/- 0.4 |
| hybrid_or | main | 0.7007 +/- 0.1632 | 0.9992 +/- 0.0000 | 0.8153 +/- 0.1097 | 0.010724 +/- 0.007032 | 107.24 +/- 70.32 | 3720.0 +/- 0.0 | 1810.2 +/- 1186.9 | 3.0 +/- 0.0 |
| hybrid_and | main | 1.0000 +/- 0.0000 | 0.2978 +/- 0.0001 | 0.4590 +/- 0.0001 | 0.000000 +/- 0.000000 | 0.00 +/- 0.00 | 1108.8 +/- 0.4 | 0.0 +/- 0.0 | 2614.2 +/- 0.4 |
| hybrid_score | main | 0.9936 +/- 0.0027 | 0.8284 +/- 0.1054 | 0.9005 +/- 0.0641 | 0.000118 +/- 0.000050 | 1.18 +/- 0.50 | 3084.2 +/- 392.5 | 20.0 +/- 8.4 | 638.8 +/- 392.5 |
| rules | check | 0.9800 | 0.6506 | 0.7820 | 0.000400 | 4.00 | 3286.0 | 67.0 | 1765.0 |
| isolation_forest | check | 0.6235 +/- 0.1073 | 0.6247 +/- 0.0316 | 0.6219 +/- 0.0661 | 0.011897 +/- 0.004557 | 118.97 +/- 45.57 | 3155.2 +/- 159.7 | 1992.4 +/- 763.2 | 1895.8 +/- 159.7 |
| hybrid_or | check | 0.7232 +/- 0.0836 | 0.9994 +/- 0.0000 | 0.8370 +/- 0.0551 | 0.011966 +/- 0.004624 | 119.66 +/- 46.24 | 5048.0 +/- 0.0 | 2004.0 +/- 774.4 | 3.0 +/- 0.0 |
| hybrid_and | check | 0.9624 +/- 0.0175 | 0.2758 +/- 0.0316 | 0.4279 +/- 0.0371 | 0.000331 +/- 0.000155 | 3.31 +/- 1.55 | 1393.2 +/- 159.7 | 55.4 +/- 25.9 | 3657.8 +/- 159.7 |
| hybrid_score | check | 0.9506 +/- 0.0112 | 0.7737 +/- 0.1031 | 0.8502 +/- 0.0623 | 0.001212 +/- 0.000287 | 12.12 +/- 2.87 | 3908.2 +/- 520.9 | 203.0 +/- 48.0 | 1142.8 +/- 520.9 |

### R4.3. Rules vs Isolation Forest on the anomalous test blocks, per seed (Cells 14, 18)

`score_hybrid_added_TP` = anomalous blocks alerted by the score-based hybrid but not by the rules;
`score_hybrid_dropped_rule_TP` = anomalous blocks caught by the rules but not alerted by the score-based hybrid.

| split | seed | anomalous_test_blocks | caught_by_rules | caught_by_IF | caught_by_both | IF_caught_rules_missed | rules_caught_IF_missed | missed_by_both | normal_flagged_by_IF_not_rules | score_hybrid_added_TP | score_hybrid_dropped_rule_TP |
|---|---|---|---|---|---|---|---|---|---|---|---|
| main | 0 | 3723 | 2686 | 2143 | 1109 | 1034 | 1577 | 3 | 2677 | 685 | 0 |
| main | 1 | 3723 | 2686 | 2143 | 1109 | 1034 | 1577 | 3 | 2677 | 28 | 0 |
| main | 2 | 3723 | 2686 | 2143 | 1109 | 1034 | 1577 | 3 | 510 | 681 | 0 |
| main | 3 | 3723 | 2686 | 2142 | 1108 | 1034 | 1578 | 3 | 510 | 5 | 92 |
| main | 4 | 3723 | 2686 | 2143 | 1109 | 1034 | 1577 | 3 | 2677 | 684 | 0 |
| check | 0 | 5051 | 3286 | 3101 | 1339 | 1762 | 1947 | 3 | 1314 | 306 | 0 |
| check | 1 | 5051 | 3286 | 3020 | 1258 | 1762 | 2028 | 3 | 2552 | 1210 | 0 |
| check | 2 | 5051 | 3286 | 3414 | 1652 | 1762 | 1634 | 3 | 902 | 1165 | 0 |
| check | 3 | 5051 | 3286 | 3196 | 1434 | 1762 | 1852 | 3 | 2366 | 298 | 0 |
| check | 4 | 5051 | 3286 | 3045 | 1283 | 1762 | 2003 | 3 | 2551 | 132 | 0 |

## Verdict on the hypotheses (Chat 4)

The definitions are those of the method. The verdict uses the **main split**; the check split is reported next to it.
Source: Cells 14, 15 and 17 of `notebooks/04_hybrid_evaluation.ipynb` (tables R4.1-R4.3).

### V1. H1 - SUPPORTED on the main split (same result on the check split)

H1: Isolation Forest detects labelled anomalies that the rule-based detector misses, so the hybrid detects more true
anomalies than rule-based detection alone.

| Condition (method) | Main split | Check split |
|---|---|---|
| (a) In every one of the 5 seeds, IF catches anomalous test blocks that the rules miss | Yes: 1,034 blocks in every seed (0-4) | Yes: 1,762 in every seed |
| (b) Recall of OR > recall of the rules | Yes: 0.9992 +/- 0.0000 vs 0.7215 (also in every seed) | Yes: 0.9994 vs 0.6506 |
| Gain in recall (OR - rules) | +0.2777 in every seed (= 1,034 / 3,723) | +0.3488 (= 1,762 / 5,051) |
| Extra false alarms (OR - rules) | 2,677 (seeds 0, 1, 4) and 510 (seeds 2, 3); mean 1,810.2 +/- 1,186.9 | 902-2,552; mean 1,937.0 |
| False alarms per 10,000 normal blocks | rules 0.00 -> OR 107.24 +/- 70.32 | rules 4.00 -> OR 119.66 +/- 46.24 |

- **What it means:** of the 1,037 anomalous main test blocks the rules miss, Isolation Forest catches 1,034; only 3 are missed by
  both (in every seed). The recall gain is large and does not depend on the seed. It is paid for with false alarms: the rules
  have none on the main test part, OR has 510 or 2,677 depending on the seed.
- **The 1,034 is the same in every seed**, although the Isolation Forest false alarms change strongly between seeds (510 vs 2,677,
  R3.4). The seed therefore changes which normal blocks cross the threshold, but not which rule-missed anomalies are caught.
  **Verified in the error analysis (Q2):** the 1,034 are the same blocks in all five seeds. 680 of them are `E5x1 E22x1`
  (a write that stops after the first step) and 335 are re-replication with unusual counts; none of their exact patterns occurs in
  any normal training block, and their scores are far above the threshold (seed 0: median 0.7318, min 0.6414).
  See `notes/error_analysis.md`, Section 6.

### V2. H2 - SUPPORTED on the main split, by the score-based strategy only (same result on the check split)

H2: At least one hybrid combination strategy achieves a higher F1-score than both rule-based and Isolation Forest detection alone.
Condition (method): on the main split, the mean F1 of at least one hybrid > F1 of the rules **and** > mean F1 of Isolation Forest.

| Detector | Main: F1 | Main: vs rules | Main: vs IF | Main: beats both | Check: F1 | Check: beats both |
|---|---|---|---|---|---|---|
| rules | 0.8382 | - | - | - | 0.7820 | - |
| isolation_forest | 0.5699 +/- 0.0933 | - | - | - | 0.6219 +/- 0.0661 | - |
| hybrid_or | 0.8153 +/- 0.1097 | -0.0229 | +0.2454 | No | 0.8370 +/- 0.0551 | Yes |
| hybrid_and | 0.4590 +/- 0.0001 | -0.3792 | -0.1109 | No | 0.4279 +/- 0.0371 | No |
| hybrid_score | 0.9005 +/- 0.0641 | +0.0623 | +0.3307 | **Yes** | 0.8502 +/- 0.0623 | Yes |

- **Score-based strategy:** mean F1 0.9005 vs 0.8382 (rules) and 0.5699 (IF). It keeps the high precision of the rules
  (0.9936 +/- 0.0027; 20.0 +/- 8.4 false alarms, 1.18 per 10,000 normal blocks) and raises recall from 0.7215 to 0.8284 +/- 0.1054.
- **Honest limits of this support:**
  1. **It rests on the mean and depends on the seed.** Per seed, the score-based F1 on the main split is 0.9472, 0.8426, 0.9467,
     0.8191, 0.9470 (seeds 0-4). In seed 3 it is **below** the rules (0.8191 < 0.8382), in seed 1 only slightly above (0.8426).
     The difference to the rules (+0.0623) is about one standard deviation (0.0641). The method defines H2 on the mean, so H2 is
     supported as defined; no significance test was planned, and none is claimed. On the check split the score-based F1 is above
     the rules in all 5 seeds (0.7961-0.9201 vs 0.7820).
  2. **Why seeds 1 and 3 are weaker:** the score-based hybrid adds 685, 28, 681, 5 and 684 detections beyond the rules (seeds 0-4,
     R4.3). The scaling uses the min and max score of the training blocks (D28), and the max comes from the single most unusual
     training block, which differs per seed. The cut for blocks without a rule match (scaled 0.84) therefore corresponds to a raw
     Isolation Forest score of 0.7160, 0.7296, 0.7032, 0.7222, 0.7147 (seeds 0-4; computed from D28 as min + 0.84 x (max - min)).
     The two seeds with the highest raw cut (1 and 3) add almost nothing. **Verified in the error analysis (Q3):** the difference is one group of
     680 blocks with the single pattern `E5x1 E22x1`: seed 0 raw 0.7318 -> scaled 0.873 (alerted); seed 1 raw 0.7265 -> scaled
     0.8337 (not alerted); the same 680 are lost in seed 3. Both the lower raw score and the higher raw cut play a part. In seed 3
     the cut for rule matches (scaled 0.04, raw 0.3349) also drops 92 rule detections: all R8_empty_packet blocks with one exact
     pattern and scaled score 0.0385 (Q3). On the check split the relation between raw
     cut and added detections is weaker, because each seed's model gives different raw scores. This sensitivity of min-max scaling
     to one extreme training block is a limitation of the score-based strategy as implemented. A more robust scaling (for example
     by percentiles) was not tried; the setting was not changed after seeing the test results.
  3. **The bonus and threshold were chosen on a validation part where the rules look optimistic** (D29). The chosen setting
     trusts every rule match. On the main test part this held: the rules have 0 false alarms there, so the score-based strategy
     inherited none from them. On the check split the rules have 67 false alarms, and the score-based strategy has 203.0 +/- 48.0.
- **OR** does not beat the rules on the main split on average (0.8153 vs 0.8382): in seeds 2-3 it does (0.9355), in seeds 0, 1, 4
  it does not (0.7352), because of the 2,677 Isolation Forest false alarms. On the check split OR beats both (0.8370).
- **AND** is below both detectors on both splits. It alerts only on anomalies that both detect (1,109 on main), so its precision is
  1.0000 on the main split but its recall is 0.2978. It cannot add any anomaly that the rules miss.
- **Difference between the splits:** none in the verdict (H1 and H2 supported on both). The only difference in detail: OR beats
  both single detectors on the check split but not on the main split. The check-split results may be slightly optimistic (D9, D19).

### V3. Summary for Chapter 4
- H1: supported. IF recovers 1,034 of the 1,037 anomalies the rules miss on the main test part (recall +0.2777), at the cost of
  510 to 2,677 extra false alarms depending on the seed.
- H2: supported by the score-based strategy only (mean F1 0.9005 vs 0.8382 and 0.5699), with a strong seed effect (one of five
  seeds below the rules). OR mainly adds false alarms on the main split; AND loses most of the recall.
- In the words of the research problem: combining the two detectors improves detection quality only when the combination keeps
  the rules' precision (score-based); a plain OR mainly adds false alarms when Isolation Forest's threshold lets a large group of
  normal blocks through.

## D32. Check: comparison with a published Isolation Forest result on HDFS (method "Checks")

### Source chosen
- **Loglizer benchmark** (toolkit of the LogPAI group, the same group that publishes Loghub): README of
  https://github.com/logpai/loglizer, table "Benchmarking results", row Isolation Forest on HDFS: **precision 0.830,
  recall 0.776, F1 0.802**. Accessed 2026-11-30.
- Setup, read from the benchmark script https://github.com/logpai/loglizer/blob/master/benchmarks/HDFS_bechmark.py and the
  loader https://github.com/logpai/loglizer/blob/master/loglizer/dataloader.py (accessed 2026-11-30):
  - data: `HDFS.npz` (the Loghub HDFS file; the same zip as ours contains `preprocessed/HDFS.npz`), one row per block (session);
  - features: raw event counts per block (`FeatureExtractor` with no weighting and no normalisation);
  - split: `train_ratio=0.5`, `split_type='uniform'`: each class is split 50/50 **in file order** (first half of the normal
    blocks and first half of the anomalous blocks for training), so the split is stratified but neither random nor chronological;
  - model: `IsolationForest(random_state=2019, max_samples=0.9999, contamination=0.03, n_jobs=4)`, trained on the training
    part **without labels** (anomalies included), one seed.
- **Why this source:** of the sources found, it is the closest to our setup (same dataset files, same unit, same feature type,
  unsupervised training on data that contains anomalies, almost the same contamination).
- **Limits of the source:** it is a toolkit README, not a peer-reviewed paper. The README asks users to cite He, Zhu, He and Lyu,
  "Experience Report: System Log Analysis for Anomaly Detection", ISSRE 2016, but [TODO: confirm whether that paper reports
  Isolation Forest; it is believed to evaluate six other methods, so the Isolation Forest number should be cited to the
  repository, not to the paper]. The README does not say whether the numbers are test-set results (the script prints both
  training and test results) and reports a single run without a standard deviation.
- **Sources considered and not used as the comparison:** Nyyssölä and Mäntylä (arXiv 2312.01934) report only AUC-ROC for
  Isolation Forest on HDFS (0.978 with event representation, training data including anomalies), not precision/recall/F1.
  Guo, Yuan and Wu, LogBERT (arXiv 2103.04475, 2021) report Isolation Forest on HDFS with precision 0.5360, recall 0.6941,
  F1 0.6049, but on a differently parsed HDFS variant (46 log keys, 10,647 anomalous test sequences) with about 5,000 normal
  training sequences; their setup is too different for a direct comparison. Both are kept as context: published
  Isolation Forest results on HDFS vary widely with the setup.

### Comparison

| | Loglizer benchmark | This work - main split (5 seeds) | This work - check split (5 seeds) |
|---|---|---|---|
| Precision | 0.830 | 0.5899 +/- 0.1989 | 0.6235 +/- 0.1073 |
| Recall | 0.776 | 0.5756 +/- 0.0001 | 0.6247 +/- 0.0316 |
| F1 | 0.802 | 0.5699 +/- 0.0933 (seeds: 0.5017-0.6722) | 0.6219 +/- 0.0661 (seeds: 0.5681-0.7238) |
| Split | per class, 50/50, file order | chronological 70/30 | stratified random 70/30 |
| Test anomaly share | 2.93 % (computed: the split keeps the overall share) | 2.16 % | 2.93 % |
| contamination | 0.03 | 0.0326 | 0.0326 |
| max_samples (blocks per tree) | 0.9999 (almost all training blocks, about 287,500) | "auto" = 256 | "auto" = 256 |
| Seeds | 1 (2019) | 0-4 | 0-4 |

Sources: R3.3 and R3.2 of this file (notebook 03) and the loglizer files above. Our numbers are the same in notebook 04 (R4.2).

### Explanation of the difference
The difference is large: F1 0.802 vs 0.5699 (main) and 0.6219 (check); even the best seed (0.6722 main, 0.7238 check) stays
below 0.802. Possible reasons, in the order of their likely weight. None of them was tested, because testing them would mean
changing settings after seeing the test results:

1. **Size of the sub-sample per tree (`max_samples`).** Loglizer builds each tree from almost all training blocks; we use the
   scikit-learn default of 256 blocks (D20). With 256 blocks a tree is shallow (scikit-learn limits the depth to
   ceil(log2(256)) = 8) and can separate only the coarsest patterns; with about 287,500 blocks a tree can grow about 19 levels and
   separate much finer differences in the event counts. Many HDFS blocks share the same count pattern (Chat 3, Cell 5, and R3.4), so
   this difference can change which groups of identical normal blocks end up above the threshold. This fits our main finding
   about Isolation Forest: a group of about 2,167 normal test blocks crosses the threshold or not depending on the seed (R3.4).
   Interpretation, not verified.
2. **Split and anomaly share.** On the main split the test period has fewer anomalies (2.16 %) than the training period
   (3.26 %, D5). With the threshold fixed on the training part, a lower share of anomalies in the test part lowers precision.
   The check split has the same share as loglizer (2.93 %) and a higher F1 (0.6219), which is consistent with this reason,
   but it is still far below 0.802, so the split alone does not explain the gap.
3. **Seed variation versus a single run.** Our F1 varies between 0.50 and 0.67 (main) and between 0.57 and 0.72 (check) only
   because of the seed. A single published run with one seed can lie anywhere in such a range; the loglizer table gives no
   spread.
4. **Unknown details of the published number:** whether it is a test-set result, and which version of scikit-learn was used.

**Conclusion for the thesis:** our Isolation Forest result is lower than the loglizer benchmark. The most likely reason is the
different sub-sample size per tree, together with the chronological split; the comparison does not point to an error in our
pipeline (the same features and the same type of training data give results of the same order as the other published
Isolation Forest result, F1 0.6049 in LogBERT). This is reported as a limitation: the Isolation Forest settings were kept at the
scikit-learn defaults, except contamination, and were not tuned for HDFS. The verdict on H1 and H2 does not depend on this
comparison, but a stronger Isolation Forest could change the H2 result for OR (fewer false alarms).

**For thesis/literature.md:** add the loglizer repository (and He et al., ISSRE 2016, for the toolkit), Nyyssölä and Mäntylä
(arXiv 2312.01934) and Guo, Yuan and Wu (arXiv 2103.04475), with the access date 2026-11-30.

## D33. Error analysis (method "Error analysis")
- **Decision:** For each detector, false alarms and missed anomalous blocks on the test part of the **main split**; seed 0 for the
  four IF-based detectors (fixed in advance, the same seed as the viewer). Up to 15 of each are drawn at random
  (`random_state = 0`); if there are 15 or fewer, all are shown (author's instruction). The rules and AND have no false alarm on
  the main split (seed 0); for them 15 of the 67 check-split false alarms (seed 0) are shown as a labelled supplement. All errors
  are also grouped by the set of events present (Cell 20), so that the description does not rest on the sample alone.
- **Reason:** The method asks for 10-20 false alarms and missed blocks per detector; 15 lies in that range. A random sample
  with a fixed seed means the examples were not picked by hand, and the same examples appear on every rerun.
- **Result:** 138 blocks shown; written up in `notes/error_analysis.md` with the event templates and three answered questions
  (Q1-Q3).
- **Main findings:** (1) the rules miss anomalies defined by missing steps or unusual counts (680 blocks `E5x1 E22x1`), Isolation
  Forest misses anomalies defined by one message whose text matters (E20 in 1,140 blocks, E27, E13); (2) errors come in large
  groups of identical blocks, so a fixed cut on the Isolation Forest score moves whole groups and causes the step-like seed
  effects (Q1: 2,167 normal blocks; Q3: 680 anomalous blocks and 92 rule detections); (3) the same template E20 occurs in normal
  and anomalous blocks.
- **Open:** [TODO: compare the share of the pattern `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3` among normal blocks of the training and
  test periods before using the "no deletion near the end of the log" interpretation in Chapter 4.]
- **Where:** Cells 19-21.

## D34. Output file results/alerts.json (for the alert viewer)
- **Decision:** One JSON file, read by the viewer only. Made by Cells 22-24 of `notebooks/04_hybrid_evaluation.ipynb`, final run
  finished 2026-12-01 04:14 UTC: **8.86 MB** (limit 20 MB), 11,564 distinct alerted blocks, up to 3 example log lines per block
  (10,189 blocks have 3 lines; the others have fewer lines in the whole log, e.g. the `E5x1 E22x1` blocks have 2).
- **Seed:** all alert lists use **seed 0** (choice D, fixed before the results). The file also holds the seed-0 confusion matrix
  of every list (`alert_list_confusion`), so the viewer can show it next to the 5-seed means of `results/metrics.csv` and label
  both. The rules are deterministic (no seed).
- **Reason (seed 0):** The method says to use one seed if the alert list is very large. Seed 0 was fixed before any result
  was seen, so the seed was not chosen to make the list look better.
- **Structure:**
  - `meta`: source notebook, creation time, dataset, `scope_note`, `alert_seed` and `alert_seed_note`, split and detector
    descriptions, `score_hybrid` (bonus 0.80, threshold 0.84), `if_threshold_seed0`, `true_label_values`, `alert_columns`
    and their description, `log_lines_per_block`, `templates` (E1-E29).
  - `alert_list_confusion[split][detector]`: TP, FP, TN, FN, precision, recall, f1, fpr, false_alarms_per_10k_normal (seed 0).
  - `alerts[split][detector]`: list of rows `[block_id, true_label, flagged_by, matched_rules, if_score, if_score_scaled,
    combined_score]`; `flagged_by` = `rules`, `isolation_forest` or `both`; the last two values only for `hybrid_score`
    (otherwise null).
  - `blocks[block_id]`: `events` (counts, e.g. `E5x1 E22x1`) and `log_lines` (example lines from `HDFS.log`).
- **Check:** Cell 24 reads the file back and checks for every list that the number of rows = TP + FP, the number of anomalous
  rows = TP, and every block has an entry in `blocks`.

| Split | Detector | Alerts (seed 0) | TP | FP |
|---|---|---|---|---|
| main | rules | 2,686 | 2,686 | 0 |
| main | isolation_forest | 4,820 | 2,143 | 2,677 |
| main | hybrid_or | 6,397 | 3,720 | 2,677 |
| main | hybrid_and | 1,109 | 1,109 | 0 |
| main | hybrid_score | 3,395 | 3,371 | 24 |
| check | rules | 3,353 | 3,286 | 67 |
| check | isolation_forest | 4,482 | 3,101 | 1,381 |
| check | hybrid_or | 6,429 | 5,048 | 1,381 |
| check | hybrid_and | 1,406 | 1,339 | 67 |
| check | hybrid_score | 3,823 | 3,592 | 231 |

- **Note for the viewer chat:** on the main split, seed 0 is one of the three Isolation Forest seeds with 2,677 false alarms; the
  5-seed mean is 1,810.2 (R4.2). The page must say that the list is seed 0 and the metrics table is the mean over five seeds.

## Files made or changed in Chat 4
- `notebooks/04_hybrid_evaluation.ipynb` (new)
- `results/metrics.csv`, `results/alerts.json` (new)
- `results/figures/hybrid_score_validation_f1.png`, `results/figures/cm_main_rules.png`, `cm_main_isolation_forest.png`,
  `cm_main_hybrid_or.png`, `cm_main_hybrid_and.png`, `cm_main_hybrid_score.png` (new)
- `notes/error_analysis.md` (new); `notes/decisions.md` (D25, R3.4 updated; D26-D34, R4.1-R4.3, V1-V3 added)

## Open items after Chat 4
- [TODO: confirm whether He et al., ISSRE 2016, reports Isolation Forest; cite the loglizer repository for the benchmark number (D32).]
- [TODO: compare the share of the pattern `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3` among normal blocks of the training and test periods (D33).]
- Add to `thesis/literature.md`: loglizer repository and He et al. (2016); Nyyssölä and Mäntylä (arXiv 2312.01934); Guo, Yuan and Wu
  (arXiv 2103.04475); Liu, Ting and Zhou (2008) [already CITATION NEEDED in D20, D22].

## Chat 5 - Alert viewer and cost calculator (index.html, app.js, style.css, 2026-12-01)
 
Published on GitHub Pages: https://upekar.github.io/hybrid-ai-siem-log-anomaly-detection/ (branch `main`, root folder).
Plain HTML, CSS and JavaScript; no framework, no build step, no server, no external fonts or libraries.
The page runs no detection. It reads only `results/metrics.csv`, `results/alerts.json` and, in the calculator, a file
the user chooses on their own computer. It never sends data anywhere.
 
### D35. Scope note on the page
- **Decision:** The page shows a shortened version of the "Scope" paragraph of Section 8 of the work guide, in its own
  wording, written directly into `index.html`. The sentence "These logs record system failures, not hacker attacks. The
  results do not claim to detect specific attacks." is in bold. The "Practical value" paragraph of Section 8 is not repeated;
  the calculator section has its own one-line explanation.
- **Reason:** `meta.scope_note` in `results/alerts.json` agrees with Section 8 in meaning but omits two points (results are
  measured on data the detectors did not see during training; every number can be reproduced). Written in the HTML, the
  note is visible even if the data files fail to load.
### D36. How the page loads the data
- **Decision:** `app.js` downloads `results/metrics.csv` and `results/alerts.json` with `fetch()` from the same site. CSV values
  are kept as the original text and shown unchanged ("value ± sd" where the `_sd` column is not NA), so the page matches the
  file character for character. The page stops with an error message if any of the 27 columns of D30 is missing.
- **Note:** Opened directly from the disk (`file://`), browsers block `fetch()`; the page then explains how to open it
  (GitHub Pages or `python -m http.server`).
- **Reason:** Reading files from the same site needs no server, backend or database (project rule). Keeping the CSV text
  unchanged guarantees that the page shows exactly the numbers in the file.
### D37. Two confusion matrices per detector
- **Decision:** The page shows (1) the matrix from `results/metrics.csv` (mean ± sd over seeds 0-4; single result for the
  rules) and (2) the seed-0 matrix from `alert_list_confusion` in `results/alerts.json`, each with its own caption and source line.
- **Reason:** The alert list uses seed 0 only (D34). Showing both lets the reader connect the list to its own matrix while the
  metrics table stays the 5-seed mean. A yellow note above the alert list states this.
### D38. Alert list
- **Decision:** Seed-0 alerts of the selected detector and split, in file order, 100 rows per page, with a filter (all / TP / FP)
  and a block-ID search. Reason column: rule names (`flagged_by = rules`), Isolation Forest score and the seed-0 threshold
  (`isolation_forest`), or both; for the score-based hybrid the combined score is shown as scaled score (+ bonus 0.80 if a rule
  matched) ≥ 0.84. Clicking a row shows the block's events with their templates and up to 3 example log lines.
- **Reason:** The method asks for a list of alerts with block ID, true label, reason and example log lines. Paging keeps the
  page usable for the longest lists (up to 6,429 alerts, D34); the filter and search help to find false alarms and single blocks.
### D39. Cost calculator
- **Decision:** For every detector and both splits: total cost = FN × cost of a miss + FP × cost of a false alarm, using the `FN`
  and `FP` columns of the metrics file (5-seed means for the IF-based detectors, single values for the rules). The lowest total per
  split is highlighted; equal totals are all highlighted (floating-point tolerance 1e-9 relative). Costs must be numbers ≥ 0.
- **User file:** read with `FileReader` in the browser, never uploaded. It needs at least the columns `detector`, `split`, `FN`,
  `FP`; otherwise an error is shown and the previous data stay in use. Windows line endings and a byte-order mark (Excel) are accepted.
- **Reason:** The formula is the one given by the method. The `FN` and `FP` columns of `results/metrics.csv` are the reported
  results, so the calculator uses the same numbers as the thesis. Reading the user's file in the browser meets the rule that
  the viewer never sends data anywhere.
- **Break-even cost ratios (computed in Chat 5 from `results/metrics.csv`, exact arithmetic; to be confirmed with the calculator
  before use in the thesis):** with k = cost of a miss / cost of a false alarm, the cheapest detector is
  - main split: rules for k < 0.0502 (a false alarm costs more than 19.91 misses); score-based hybrid for 0.0502 < k < 2.8157;
    hybrid OR for k > 2.8157. Isolation Forest alone and AND are never cheapest on the main split.
  - check split: AND for k < 0.0061 (a false alarm costs more than 163.17 misses); rules for 0.0061 < k < 0.2186; score-based
    hybrid for 0.2186 < k < 1.5801; hybrid OR for k > 1.5801.
  - Example from the live page: miss = 1, false alarm = 19 → score-based cheapest on main (1,018.8 vs rules 1,037);
    false alarm = 20 → rules cheapest (1,037 vs 1,038.8).
  - For Chapter 4 / Statement 3: the recommended strategy depends on the cost ratio, and the ranges differ between the splits
    (for 0.0502 < k < 0.2186 the main split favours score-based, the check split the rules). These use 5-seed means; single seeds
    differ strongly (R4.1).
### D40. Light and dark mode (added at the author's request)
- **Decision:** The page follows the computer's colour setting (CSS `prefers-color-scheme`); a button in the header switches
  between light and dark. The choice is stored in the user's own browser (`localStorage`, key `alert-viewer-theme`, value `light`
  or `dark`). It changes only colours, not data or calculations. If storage is blocked, the page still works.
- **Reason:** Requested by the author for readability in different lighting. It has no effect on any number shown.
### Files made or changed in Chat 5
- `index.html`, `app.js`, `style.css` (new, repository root)
- `notes/decisions.md` (this section added); `notes/test_log.md` (Chat 5 tests)

## Chat 6 - Test and freeze (2026-12-03)

All four notebooks were rerun from scratch, the viewer was tested in four browser environments, and every file in the
repository was measured. All checks and fingerprints are in `notes/test_log.md` (Chat 6). Environment of the reruns
(Cell 1 of each notebook): Python 3.13.18, pandas 2.2.3, numpy 2.4.6, scikit-learn 1.6.1, matplotlib 3.10.0 - the same as
in Chats 1-5.

### D41. How the notebooks were rerun and compared
- **Decision:** Each notebook was opened directly from the `main` branch on GitHub (commit `1f8e3ee`) in a fresh Colab
  session (Runtime -> Disconnect and delete runtime, then Run all). After the last cell, a temporary comparison cell was
  pasted at the end; it downloads the stored file from GitHub and compares it with the file made by the run. The
  comparison cell was **not** saved into the notebooks, and no notebook was changed.
- **How the comparison works:** first the SHA-256 fingerprint of the two files (byte for byte). If the fingerprints differ:
  CSV files are compared cell by cell as text, PNG figures pixel by pixel, and `results/alerts.json` field by field with
  only `meta.created_utc` ignored.
- **Reason:** A fresh session proves that the results depend only on the notebooks, the public dataset and the files in
  the repository, not on leftover files of earlier sessions. Opening the notebooks from GitHub means that exactly the
  stored version was run. Keeping the comparison cell out of the notebooks leaves the tested notebooks unchanged.
- **Where:** comparison cell in Chat 6; outcomes in `notes/test_log.md`, C1-C17.

### D42. When a rerun file counts as matching
- **Decision:** A rerun file matches the stored file if it is byte-for-byte identical, or, where the file stores its own
  creation time, if everything except that time is identical. Any other difference counts as "different" and would have
  stopped the freeze until explained.
- **Reason:** A creation time must differ between runs and says nothing about the results. Everything that carries a result
  (predictions, scores, metrics, alert lists, figures) has to be exactly the same.
- **Outcome:** 17 of 17 files match: 16 byte for byte; `results/alerts.json` with the same content and the same size
  (8,855,482 bytes), differing only in `meta.created_utc` (2026-12-01 04:14 UTC stored, 2026-12-03 03:04 UTC rerun).

### D43. The stored results/alerts.json is kept
- **Decision:** The `results/alerts.json` made on 2026-12-01 stays in the repository. The rerun copy of 2026-12-03 is not
  uploaded.
- **Reason:** Its content is identical (D42). Replacing it would change a results file only to update its creation time,
  which would go against the freeze (D44) and would make the fingerprint of the tested live site (V0) out of date.

### D44. Freeze of the results
- **Decision:** From 2026-12-03 the following files are frozen and are not changed any more: everything in `results/`
  (including `results/figures/`), `data/splits.csv.gz`, `rules/rules.md` and the four notebooks in `notebooks/`. Their
  SHA-256 fingerprints are listed in `notes/test_log.md` (Chat 6, Section F "Frozen files").
  The frozen state is commit `1f8e3ee8da20dd6a65bafe294e04a5fb8d2b4ea2`, on which all Chat 6 tests were run. The upload that
  completes Chat 6 changes only `README.md`, `notes/decisions.md` and `notes/test_log.md`, so the frozen files stay as in
  that commit (they can be checked with the list in `notes/test_log.md`, Section F).
- **What may still change:** `README.md`, the files in `notes/` and `thesis/`, and new files such as
  `notes/defence_questions.md`. The viewer files (`index.html`, `app.js`, `style.css`) are not planned to change; any change
  must not alter any number shown, and the viewer tests (V0-V12) must then be repeated.
- **If a frozen file ever has to change:** only with a new decision in this file that states the reason, a full rerun of the
  notebooks and a new entry in `notes/test_log.md`.
- **Reason:** Every number in the thesis must come from a file in the repository. Freezing the files after a successful
  rerun guarantees that the thesis text, the viewer and the repository show the same, reproducible results.

### D45. Unit for file sizes
- **Decision:** File sizes in the notes and the thesis are given in MB = 1,000,000 bytes, with the exact byte count where it
  matters.
- **Reason:** The notebooks already print sizes this way (for example 14.8 MB in D24). GitHub shows sizes in units of
  1,048,576 bytes (for example about 14.1 MB for the same file); both describe the same bytes. The 20 MB limit is met in
  either unit (largest file 14,793,535 bytes).

### D46. Viewer on a phone: alert table scrolls sideways (accepted, not changed)
- **Decision:** On the iPhone (Safari) the alert table must be scrolled sideways inside its box to see all columns
  (`.table-wrap { overflow-x: auto; }`). This is accepted; the viewer is not changed.
- **Reason:** The page works as designed: the rest of the page fits the screen, and all numbers and calculations are correct
  on the phone (test P1, V1-V12). The viewer is designed mainly for a desktop screen, as an analyst tool. Changing it now would
  require repeating the viewer tests (D44). To be mentioned as a small usability limitation in Chapter 3.

### D47. Content of README.md
- **Decision:** `README.md` was rewritten in Chat 6. It explains the project, the scope, the data, the method (including the
  internal fit/validation division and the full formula of the score-based hybrid), the main-split results, how to run the
  notebooks, and the viewer with its link. The results table is copied from `results/metrics.csv` (rounded to 4 decimals,
  as in R4.2). The scope section states that all measured results describe the detection of labelled failures in HDFS_v1 only
  and that results for attacks were not tested.
- **Reason:** The README is the first page a reader of the repository sees; it must not claim more than the experiments show
  (project SCOPE and writing rules). The old README described plans that are now finished.
- **Licence:** only the dataset licence (CC BY 4.0) is stated. No licence file for the project's own code was added.
  [TODO: decide with the supervisor whether a code licence (for example MIT) should be added.]

## Results of Chat 6 (summary; details in notes/test_log.md)

| Check | Outcome |
|---|---|
| Rerun of `01_data.ipynb` (fresh session, 2026-12-03) | `data/splits.csv.gz` identical |
| Rerun of `02_rules.ipynb` (finished 2026-12-02 23:46 UTC) | rule fingerprint unchanged; 2 of 2 files identical |
| Rerun of `03_isolation_forest.ipynb` (finished 2026-12-03 00:01 UTC) | same settings chosen; 6 of 6 files identical |
| Rerun of `04_hybrid_evaluation.ipynb` (finished 2026-12-03 03:04 UTC) | same bonus and threshold; 7 of 8 files identical, `alerts.json` same content (D42) |
| Live site serves the verified files | 5 of 5 fingerprints match |
| Viewer and cost calculator | pass in Chrome, Edge, Firefox (computer) and Safari (iPhone); phone observation D46 |
| File sizes | 31 files, all under 20 MB (largest 14.79 MB) |

## Files made or changed in Chat 6
- `README.md` (rewritten)
- `notes/decisions.md` (Reason lines added to D5, D15, D16, D21, D24, D27, D30, D31, D33, D34, D36, D38, D39, D40; Chat 6
  section with D41-D47 added)
- `notes/test_log.md` (Chat 6 section added)
- No file in `results/`, `data/`, `rules/` or `notebooks/` was changed.

## Open items after Chat 6
- [TODO: confirm whether He et al., ISSRE 2016, reports Isolation Forest; cite the loglizer repository for the benchmark number (D32).]
- [TODO: compare the share of the pattern `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3` among normal blocks of the training and test
  periods (D33). This needs a new analysis; it must not change any frozen file (D44).]
- [TODO: decide on a code licence (D47).]
- Add to `thesis/literature.md`: loglizer repository and He et al. (2016); Nyyssölä and Mäntylä (arXiv 2312.01934); Guo, Yuan
  and Wu (arXiv 2103.04475); Liu, Ting and Zhou (2008) [CITATION NEEDED in D20, D22]; Zhu et al. (2023), Loghub.
