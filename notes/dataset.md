# Dataset: Loghub HDFS_v1

All numbers below come from running `notebooks/01_data.ipynb` in Google Colab on 2026-11-30 (UTC). Source and download details are in `data/README.md`.

## Labelled unit

- The labelled unit is the **block**, identified by its block ID (for example `blk_-1608999687919862906`).
- `preprocessed/anomaly_label.csv` has one row per block: 575,061 rows, 575,061 unique block IDs, no empty block IDs.
- **Every block has exactly one label**, either `Normal` or `Anomaly`. No label is missing.
- `Event_traces.csv` and `Event_occurrence_matrix.csv` contain the same 575,061 blocks. Their `Label` column (`Success` / `Fail`) agrees with `anomaly_label.csv` for every block (`Success` = `Normal`, `Fail` = `Anomaly`; 0 disagreements).
- The Loghub HDFS readme states that logs were sliced into traces by block ID and each trace was labelled normal or anomaly, using manual labelling with handcrafted rules (https://raw.githubusercontent.com/logpai/loghub/master/HDFS/README.md).

## Raw log (HDFS.log)

| Item | Value |
|---|---|
| Log lines | 11,175,629 |
| Lines with a malformed timestamp | 0 |
| Lines that mention at least one block ID | 11,175,629 |
| Lines out of time order | 0 |
| Distinct block IDs in the log | 575,061 |
| First log line | 2008-11-09 20:35:18 |
| Last log line | 2008-11-11 11:16:28 |
| Labelled blocks not found in the log | 0 |
| Block IDs in the log without a label | 0 |
| Start of the first block / last block | 2008-11-09 20:35:18 / 2008-11-11 11:04:13 |

Timestamps in the log have one-second resolution (format `YYMMDD HHMMSS`).

## Blocks: total and per split

| Part | Blocks | Normal | Anomalous | Anomaly share |
|---|---|---|---|---|
| All blocks | 575,061 | 558,223 | 16,838 | 2.93 % |
| Main split (chronological) - training | 402,542 | 389,427 | 13,115 | 3.26 % |
| Main split (chronological) - test | 172,519 | 168,796 | 3,723 | 2.16 % |
| Check split (stratified random, seed 42) - training | 402,542 | 390,755 | 11,787 | 2.93 % |
| Check split (stratified random, seed 42) - test | 172,519 | 167,468 | 5,051 | 2.93 % |

## Main split periods (by start time of the block)

| Part | First block starts | Last block starts |
|---|---|---|
| Training | 2008-11-09 20:35:18 | 2008-11-11 06:00:46 |
| Test | 2008-11-11 06:00:46 | 2008-11-11 11:04:13 |

- 17 blocks start in the boundary second (2008-11-11 06:00:46). They are divided between training and test by the order of their first line in the file.
- The training period covers about 33.4 hours and the test period about 5.1 hours of block start times (computed from the times above). The split is 70/30 by number of blocks, not by time.
- The anomaly share is higher in the training period (3.26 %) than in the test period (2.16 %).

## Environment of the run

Output of Cell 1 of `notebooks/01_data.ipynb` in Google Colab, 2026-11-30:

| Software | Version |
|---|---|
| Python | 3.13.18 (Linux-6.6.159+-x86_64-with-glibc2.39) |
| pandas | 2.2.3 |
| numpy | 2.4.6 |
| scikit-learn | 1.6.1 |
| matplotlib | 3.10.0 |

The notebook was also tested with pandas 3.0.5 on a small sample of the log (not the full dataset).
