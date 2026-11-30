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
