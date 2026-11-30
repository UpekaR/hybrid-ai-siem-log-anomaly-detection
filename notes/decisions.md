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
