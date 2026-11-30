# Data

The raw dataset is **not** stored in this repository. `notebooks/01_data.ipynb` downloads it from the original source each time it runs.

## Dataset

| Item | Value |
|---|---|
| Name | Loghub HDFS_v1 (Hadoop Distributed File System log) |
| Version | HDFS_v1, from Zenodo record 8196385, record version v8 (published 2023-07-31) |
| Collection page | https://github.com/logpai/loghub |
| Zenodo record | https://zenodo.org/records/8196385 (DOI 10.5281/zenodo.8196385) |
| Download URL | https://zenodo.org/records/8196385/files/HDFS_v1.zip?download=1 |
| File | `HDFS_v1.zip`, 186.6 MB |
| MD5 checksum | `76a24b4d9a6164d543fb275f89773260` (matches the value on the Zenodo page) |
| Licence | Creative Commons Attribution 4.0 International (CC BY 4.0) |
| Download date | 2026-11-30 (UTC), by `notebooks/01_data.ipynb` in Google Colab |

### Contents of HDFS_v1.zip (as listed by the notebook)

| File | Size | Role (confirmed from the file contents) |
|---|---|---|
| `HDFS.log` | 1578.0 MB | Raw log, one log line per row. Read only in parts. |
| `preprocessed/anomaly_label.csv` | 18.6 MB | Label per block: `BlockId`, `Label` (`Normal` / `Anomaly`). Label source. |
| `preprocessed/HDFS.log_templates.csv` | 0.0 MB | 29 event templates: `EventId` (E1-E29), `EventTemplate`. |
| `preprocessed/Event_traces.csv` | 125.4 MB | Events of each block in order: `BlockId`, `Label`, `Type`, `Features`, `TimeInterval`, `Latency`. |
| `preprocessed/Event_occurrence_matrix.csv` | 53.1 MB | Count of each event per block: `BlockId`, `Label`, `Type`, `E1` ... `E29`. |
| `preprocessed/HDFS.npz` | 52.9 MB | NumPy archive. Not used. |
| `README.md` | 0.0 MB | Short readme inside the zip. Not used. |

### Citation (to be added to thesis/literature.md)

- Zhu, J., He, S., He, P., Liu, J., Lyu, M. R. Loghub: A Large Collection of System Log Datasets for AI-driven Log Analytics. IEEE ISSRE, 2023. https://arxiv.org/abs/2008.06448
- Xu, W., Huang, L., Fox, A., Patterson, D., Jordan, M. I. Detecting Large-Scale System Problems by Mining Console Logs. ACM SOSP, 2009. [TODO: confirm full author list and link before adding to thesis/literature.md]

## How to get the data

Open `notebooks/01_data.ipynb` in Google Colab and choose Runtime -> Run all. The notebook downloads the zip, checks the MD5 checksum and stops if it does not match.

## Derived files in this folder

| File | Made by | Date | Content |
|---|---|---|---|
| `splits.csv.gz` | `notebooks/01_data.ipynb`, Cell 11 | 2026-11-30 | One row per block (575,061 rows, 9.0 MB): `BlockId`, `Label`, `first_time` (time of the first log line of the block), `first_line` (line number of that line in `HDFS.log`), `split_main` (`train`/`test`, chronological 70/30), `split_check` (`train`/`test`, stratified random 70/30, seed 42). |
