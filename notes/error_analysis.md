# Error analysis

Source: output of Part E (Cells 19-21) of `notebooks/04_hybrid_evaluation.ipynb`, run in Google Colab, 2026-11-30/12-01.
Settings unchanged from `notes/decisions.md` (rules D11, Isolation Forest D20, score-based hybrid D29: bonus 0.80, threshold 0.84).

## How the cases were chosen

- **Split and seed:** test part of the **main split**. For the four detectors that use Isolation Forest: **seed 0 only**
  (fixed in advance, Chat 4 choice F; the same seed as the viewer's alert list). The metrics in `results/metrics.csv` are
  averages over seeds 0-4; on the main split seed 0 is one of the three seeds with 2,677 Isolation Forest false alarms
  (the other two seeds have 510), so the false-alarm counts below are **not** the averaged values.
- **Sample:** up to 15 false alarms (FP) and 15 missed anomalous blocks (FN) per detector, drawn at random with
  `random_state = 0`. Where there are 15 or fewer, **all** are shown.
- **Supplement:** the rules and AND have **no** false alarm on the main split (seed 0). For them, 15 of the 67 false alarms
  on the **check split** (seed 0) are shown as a clearly labelled supplement.
- **Not only the sample:** Cell 20 groups **all** errors by the set of events present; these counts are given for every
  detector. Cell 21 answers three open questions from Chats 3 and 4.
- Test labels were used here only to sort blocks into FP and FN. Nothing was tuned.

**Notation:** `E5x3` = event E5 occurs 3 times in the block. "Scaled" = Isolation Forest score scaled to 0-1 with the training
min/max of the same model (D28). "IF flag" = 1 if Isolation Forest flags the block (threshold of D21; main seed 0: raw 0.5987).

## Event templates used below

The meaning column is a reading of the template text, not information from the dataset documentation.

| Event | Template (HDFS.log_templates.csv) | Plain reading |
|---|---|---|
| E2 | Verification succeeded for [*] | a block check succeeded |
| E3 | Served block [*] to [*] | a stored block was read by a client |
| E4 | Got exception while serving [*] to [*] | a read failed on the serving side (excluded from R1, D11) |
| E5 | Receiving block [*] src: [*] dest: [*] | a data node starts to receive a block (one per replica) |
| E6 | Received block [*] src: [*] dest: [*] of size [*] | a block copy was received (re-replication) |
| E9 | Received block [*] of size [*] from [*] | a data node finished receiving a block |
| E11 | PacketResponder [*] for block [*] terminating | the write pipeline for the block closed |
| E13 | Receiving empty packet for block [*] | R8_empty_packet |
| E16 | Transmitted block [*] to [*] | a block copy was sent to another node |
| E18 | Starting thread to transfer block [*] to [*] | a block copy is started |
| E20 | Unexpected error trying to delete block [*] BlockInfo not found in volumeMap | R5_error |
| E21 | Deleting block [*] file [*] | a data node deletes the block file |
| E22 | BLOCK* NameSystem allocateBlock: [*] | the name node allocates a new block |
| E23 | BLOCK* NameSystem delete: [*] is added to invalidSet of [*] | the name node marks a replica for deletion |
| E25 | BLOCK* ask [*] to replicate [*] to [*] | the name node asks for an extra replica |
| E26 | BLOCK* NameSystem addStoredBlock: blockMap updated: [*] is added to [*] size [*] | the name node records a stored replica |
| E27 | BLOCK* NameSystem addStoredBlock: Redundant addStoredBlock request [*] | R6_redundant_request |

A complete written block in the training data typically has E22x1, E5x3, E9x3, E11x3, E26x3 (one allocation, three replicas),
often followed by deletion (E23x3, E21x3) and sometimes reads (E3, E4) or a verification (E2). This reading comes from the most
common patterns below; it is used only to describe the errors.

---

## 1. Rule-based detector (main split)

**False alarms: 0** on the main split. Supplement from the check split (67 false alarms):

Sample - check split, FP: 67 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_8086815883099083456` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 2 | `blk_8102203456674361070` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 3 | `blk_7058313842342242849` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 4 | `blk_9183944975305358709` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 5 | `blk_7889213305076298792` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 6 | `blk_8144523094881576588` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 7 | `blk_9079963157605574059` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 8 | `blk_7811844516690443288` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 9 | `blk_6350358965837169112` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 10 | `blk_8650120038784259206` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 11 | `blk_8737516360733276461` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 12 | `blk_8871576408206502077` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 13 | `blk_8550424199940378565` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 14 | `blk_8769417689100469417` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 15 | `blk_8801108209799845602` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |

- **What the templates show:** every sampled false alarm is a normal block that contains one E20 ("Unexpected error trying to
  delete block ... BlockInfo not found in volumeMap") and is otherwise a complete, deleted block with many reads
  (E3x8, E4x4). R5_error fires on the word "error". Over all 67 check-split false alarms, 65 come from R5_error and 2 from
  R7_not_in_any_file (R2.2). The same template E20 is the main signal of 1,140 anomalous blocks (see Isolation Forest misses),
  so the word "error" in E20 is not enough to separate normal from anomalous blocks. This was expected when R5 was kept (D12).

**Missed anomalous blocks: 1,037.** All errors, by set of events present (Cell 20):

| Blocks | Share | Events present |
|---|---|---|
| 680 | 65.6 % | E5 E22 |
| 335 | 32.3 % | E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |
| 11 | 1.1 % | E5 E6 E9 E11 E16 E18 E21 E22 E25 E26 |
| 7 | 0.7 % | E2 E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |
| 3 | 0.3 % | E5 E9 E11 E18 E22 E25 E26 |

13 distinct exact count patterns; scaled IF score median 0.873 (min 0.489, max 0.960).

Sample - main split, FN: 1,037 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_2349183235264582421` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 2 | `blk_929794009401517647` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 3 | `blk_7329687763235271927` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 4 | `blk_-4225868274204234385` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 5 | `blk_4868094763493758742` | Anomaly | - | 0.6514 | 0.704 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x4 E25x1 E26x4 |
| 6 | `blk_-990946166568023033` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 7 | `blk_839823863606177963` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 8 | `blk_-6126394561178321453` | Anomaly | - | 0.6414 | 0.683 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x4 |
| 9 | `blk_9049754432020047798` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 10 | `blk_3858688815345846295` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 11 | `blk_-1226992261364185222` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 12 | `blk_3273493110603006393` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 13 | `blk_-3212279083367932315` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 14 | `blk_-9144066623547419368` | Anomaly | - | 0.6942 | 0.794 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 15 | `blk_-1939810839337552285` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |

- **What the templates show:** none of the missed blocks contains a template with a warning word, so no keyword rule can fire.
  - **680 blocks (65.6 %) are `E5x1 E22x1`:** a block is allocated (E22) and one node starts receiving it (E5), and then
    nothing more is logged: no "Received block", no "terminating", no "addStoredBlock". The write appears to stop after the
    first step. The anomaly is in **what is missing**, which a rule of the form "any event matches" cannot express (D14).
  - **335 blocks (32.3 %)** have the full life cycle plus re-replication (E25, E18, E16, E6) and deletion, but with unusual
    counts: E5x4, E21x4 and E26x4 or x5 instead of 3. The anomaly is in the **counts**, not in the words.
- This matches the limit found in the training period: 2,270 of 13,115 anomalous training blocks contain only common events
  (D14).

---

## 2. Isolation Forest (main split, seed 0)

**False alarms: 2,677.** All errors (Cell 20):

| Blocks | Share | Events present |
|---|---|---|
| 2,185 | 81.6 % | E2 E5 E9 E11 E22 E26 |
| 389 | 14.5 % | E5 E6 E9 E11 E16 E18 E21 E22 E25 E26 |
| 76 | 2.8 % | E5 E6 E9 E11 E16 E18 E22 E25 E26 |
| 20 | 0.7 % | E2 E5 E6 E9 E11 E16 E18 E21 E22 E25 E26 |
| 3 | 0.1 % | E3 E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |

13 distinct exact count patterns; scaled score median 0.606 (min 0.606, max 0.960).

Sample - main split, seed 0, FP: 2,677 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_5457543734739367427` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 2 | `blk_-7798620242071194301` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 3 | `blk_8160680084101678233` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 4 | `blk_3358250320604537617` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 5 | `blk_-8936891914622496136` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 6 | `blk_8611917720383910044` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 7 | `blk_8703116479267937110` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 8 | `blk_4757759298488575441` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 9 | `blk_604964813409344779` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 10 | `blk_-1062049177138346315` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 11 | `blk_-4741924843675673822` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 12 | `blk_3781128701344777052` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 13 | `blk_-1429354014644249995` | Normal | - | 0.7106 | 0.829 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 14 | `blk_4118202250810346737` | Normal | - | 0.6945 | 0.795 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x4 |
| 15 | `blk_8061902063054172812` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |

- **What the templates show:**
  - **2,185 false alarms (81.6 %)** are a complete, verified write **without deletion**: `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3`
    (2,167 of them have exactly this pattern, Q1 below). They all get the same score (0.6052), just above the seed-0
    threshold (0.5987). This pattern occurs in 3,282 normal training blocks (Q1).
  - **Most of the rest (about 490)** show re-replication without deletion (E25, E18, E16, E6 with E5x4, E26x4 or x5) - a
    fourth replica was made. Replication events were judged normal activity when the rules were chosen (D14).
- Interpretation, not verified: in the training period most normal blocks are later deleted (E21, E23). The test period is the
  last 5.1 hours of the log, so a block written there may not be deleted before the log ends; "no deletion" may therefore
  look unusual to a model trained on the earlier period. [TODO: compare the share of the pattern
  `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3` among normal blocks of the training and test periods (from `data/splits.csv.gz` and the
  event occurrence matrix) before stating this in Chapter 4.]

**Missed anomalous blocks: 1,580.** All errors (Cell 20):

| Blocks | Share | Events present |
|---|---|---|
| 1,140 | 72.2 % | E5 E9 E11 E20 E21 E22 E23 E26 |
| 155 | 9.8 % | E5 E9 E11 E21 E22 E23 E26 E27 |
| 92 | 5.8 % | E5 E9 E11 E13 E21 E22 E23 E26 |
| 81 | 5.1 % | E5 E9 E11 E13 E22 E26 |
| 79 | 5.0 % | E5 E9 E11 E22 E26 E27 |

19 distinct exact count patterns; scaled score median 0.455 (min 0.072, max 0.586).

Sample - main split, seed 0, FN: 1,580 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_8018951714726778537` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 2 | `blk_5625167461091152421` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 3 | `blk_8924614436446471110` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 4 | `blk_6652843271687508871` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 5 | `blk_7376792477505453513` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 6 | `blk_7417711416756592629` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 7 | `blk_8742451109038788974` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 8 | `blk_2830293618804246217` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 9 | `blk_7011437493054291590` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 10 | `blk_-1344575001117453716` | Anomaly | R6_redundant_request | 0.3840 | 0.140 | 0 | E5x3 E9x3 E11x3 E21x3 E22x1 E23x3 E26x3 E27x1 |
| 11 | `blk_3904552569093584971` | Anomaly | R8_empty_packet | 0.3518 | 0.072 | 0 | E5x3 E9x3 E11x3 E13x3 E21x3 E22x1 E23x3 E26x3 |
| 12 | `blk_5397836032967382560` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 13 | `blk_8984546788451133017` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 14 | `blk_7976462483320287037` | Anomaly | R5_error | 0.5412 | 0.471 | 0 | E5x3 E9x3 E11x3 E20x2 E21x3 E22x1 E23x3 E26x3 |
| 15 | `blk_-8338611834813524437` | Anomaly | R8_empty_packet | 0.4831 | 0.349 | 0 | E5x3 E9x3 E11x3 E13x3 E22x1 E26x3 |

- **What the templates show:** the missed blocks look like a normal complete (and usually deleted) block with **one extra
  message**: E20 (unexpected error on delete; 1,140 blocks), E27 (redundant addStoredBlock; 155 + 79), or E13 (empty packet;
  92 + 81). Their counts are close to the most common normal patterns, so many random splits are needed to isolate them and their
  scores are low (scaled median 0.455). The meaning is in the **text** of one message, which count features weight like any
  other event. Every sampled miss is caught by a rule (R5, R6 or R8); of all 1,580 misses, 1,577 are caught by the rules and 3 by neither
  (R4.3, seed 0). The two detectors fail on different blocks.

---

## 3. Hybrid OR (main split, seed 0)

**False alarms: 2,677** - exactly the Isolation Forest false alarms (the rules add none on the main split). Same patterns as
Section 2.

Sample - main split, seed 0, FP: 2,677 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_5457543734739367427` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 2 | `blk_-7798620242071194301` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 3 | `blk_8160680084101678233` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 4 | `blk_3358250320604537617` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 5 | `blk_-8936891914622496136` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 6 | `blk_8611917720383910044` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 7 | `blk_8703116479267937110` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 8 | `blk_4757759298488575441` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 9 | `blk_604964813409344779` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 10 | `blk_-1062049177138346315` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 11 | `blk_-4741924843675673822` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 12 | `blk_3781128701344777052` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |
| 13 | `blk_-1429354014644249995` | Normal | - | 0.7106 | 0.829 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 14 | `blk_4118202250810346737` | Normal | - | 0.6945 | 0.795 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x4 |
| 15 | `blk_8061902063054172812` | Normal | - | 0.6052 | 0.606 | 1 | E2x1 E5x3 E9x3 E11x3 E22x1 E26x3 |

**Missed anomalous blocks: 3 (all shown).**

Sample - main split, seed 0, FN: 3 in total, 3 shown (all).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_2429961036831384938` | Anomaly | - | 0.5495 | 0.489 | 0 | E5x3 E9x3 E11x3 E18x1 E22x1 E25x1 E26x3 |
| 2 | `blk_7200427090678309568` | Anomaly | - | 0.5495 | 0.489 | 0 | E5x3 E9x3 E11x3 E18x1 E22x1 E25x1 E26x3 |
| 3 | `blk_-1791865405548036877` | Anomaly | - | 0.5495 | 0.489 | 0 | E5x3 E9x3 E11x3 E18x1 E22x1 E25x1 E26x3 |

- **What the templates show:** the 3 blocks missed by both detectors share one pattern: a complete 3-replica write
  (E5x3 E9x3 E11x3 E26x3) with a replication request (E25) and a started transfer (E18), but **no** "Transmitted" (E16) or
  "Received ... src/dest" (E6) and no deletion. The requested extra copy appears not to complete. The exact pattern never occurs
  in normal training blocks (Q2), yet the score (0.5495; scaled 0.489) stays below the threshold because the block is close to
  common normal patterns in count space.
- **OR's trade-off in one line:** it catches 3,720 of 3,723 anomalies, but its precision is decided entirely by the 2,677 or 510
  Isolation Forest false alarms (seed-dependent, Q1).

---

## 4. Hybrid AND (main split, seed 0)

**False alarms: 0** on the main split. Supplement from the check split (67 false alarms, seed 0):

Sample - check split, seed 0, FP: 67 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_8086815883099083456` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 2 | `blk_8102203456674361070` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 3 | `blk_7058313842342242849` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 4 | `blk_9183944975305358709` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 5 | `blk_7889213305076298792` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 6 | `blk_8144523094881576588` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 7 | `blk_9079963157605574059` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 8 | `blk_7811844516690443288` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 9 | `blk_6350358965837169112` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 10 | `blk_8650120038784259206` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 11 | `blk_8737516360733276461` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 12 | `blk_8871576408206502077` | Normal | R5_error | 0.6769 | 0.732 | 1 | E2x1 E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 13 | `blk_8550424199940378565` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 14 | `blk_8769417689100469417` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 15 | `blk_8801108209799845602` | Normal | R5_error | 0.6290 | 0.634 | 1 | E3x8 E4x4 E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |

- These are the same 67 blocks as the rules' check-split false alarms (R5_error on E20): in seed 0 Isolation Forest also flags
  all of them (they have many reads, E3x8 E4x4, which is unusual in counts). AND removes rule false alarms only when Isolation
  Forest does not flag them; here it removes none (in seed 1 it keeps 9 of 67, R4.1).

**Missed anomalous blocks: 2,614.** All errors (Cell 20):

| Blocks | Share | Events present |
|---|---|---|
| 1,140 | 43.6 % | E5 E9 E11 E20 E21 E22 E23 E26 |
| 680 | 26.0 % | E5 E22 |
| 335 | 12.8 % | E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |
| 155 | 5.9 % | E5 E9 E11 E21 E22 E23 E26 E27 |
| 92 | 3.5 % | E5 E9 E11 E13 E21 E22 E23 E26 |

31 distinct exact count patterns.

Sample - main split, seed 0, FN: 2,614 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_7657226616118806421` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 2 | `blk_-4221412653188153274` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 3 | `blk_2761057302113722595` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 4 | `blk_-6959934522850264148` | Anomaly | R6_redundant_request | 0.5178 | 0.422 | 0 | E5x3 E9x3 E11x3 E22x1 E26x3 E27x1 |
| 5 | `blk_-1819104424294912767` | Anomaly | R6_redundant_request | 0.3840 | 0.140 | 0 | E5x3 E9x3 E11x3 E21x3 E22x1 E23x3 E26x3 E27x2 |
| 6 | `blk_9133657471863002141` | Anomaly | R6_redundant_request | 0.5178 | 0.422 | 0 | E5x3 E9x3 E11x3 E22x1 E26x3 E27x1 |
| 7 | `blk_3975170795687811349` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 8 | `blk_6342207066442900141` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 9 | `blk_-2687669205915932552` | Anomaly | - | 0.7318 | 0.873 | 1 | E5x1 E22x1 |
| 10 | `blk_-7481253531318379507` | Anomaly | R6_redundant_request | 0.5178 | 0.422 | 0 | E5x3 E9x3 E11x3 E22x1 E26x3 E27x1 |
| 11 | `blk_7389131753930010450` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 12 | `blk_8657588407550063728` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 13 | `blk_6916360463589115769` | Anomaly | R5_error | 0.5332 | 0.455 | 0 | E5x3 E9x3 E11x3 E20x1 E21x3 E22x1 E23x3 E26x3 |
| 14 | `blk_-301196553772426723` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 15 | `blk_-1719491953395360849` | Anomaly | - | 0.6514 | 0.704 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x4 E25x1 E26x4 |

- **What the templates show:** AND misses the union of both detectors' blind spots: the "one extra message" anomalies that only
  the rules catch (E20, E27, E13) and the "missing or extra events" anomalies that only Isolation Forest catches (E5x1 E22x1 and
  the re-replication pattern). Because the two detectors catch largely **different** anomalies (only 1,109 of 3,723 are caught
  by both, R4.3), requiring agreement discards most detections.

---

## 5. Score-based hybrid (main split, seed 0)

**False alarms: 24.** All errors (Cell 20):

| Blocks | Share | Events present |
|---|---|---|
| 20 | 83.3 % | E2 E5 E6 E9 E11 E16 E18 E21 E22 E25 E26 |
| 3 | 12.5 % | E3 E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |
| 1 | 4.2 % | E2 E5 E6 E9 E11 E16 E18 E22 E25 E26 |

7 distinct exact count patterns; scaled score median 0.913 (min 0.877, max 0.960).

Sample - main split, seed 0, FP: 24 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_1541569795422116267` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 2 | `blk_-7280636783423245209` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 3 | `blk_-6209540643964511531` | Normal | - | 0.7444 | 0.900 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E22x1 E25x1 E26x4 |
| 4 | `blk_-5246168837326508881` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 5 | `blk_-5670092611495661699` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 6 | `blk_-7518039679153343366` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 7 | `blk_-1515670690082532781` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 8 | `blk_134407113958772458` | Normal | - | 0.7731 | 0.960 | 1 | E3x203 E5x10 E6x7 E9x3 E11x3 E16x4 E18x4 E21x10 E22x1 E23x10 E25x4 E26x10 |
| 9 | `blk_4706232541257435635` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 10 | `blk_7491863279772314328` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 11 | `blk_-7951819743299326227` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 12 | `blk_7319989110995766172` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 13 | `blk_-2595724875470060198` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 14 | `blk_8110064490249110219` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |
| 15 | `blk_4437281228822195961` | Normal | - | 0.7507 | 0.913 | 1 | E2x1 E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x1 E22x1 E25x1 E26x5 |

- **What the templates show:** all 24 have no rule match and a very high scaled score (>= 0.877). Most (20) are verified blocks
  with re-replication and only partial deletion (E21x1, no E23). One block was read 203 times (E3x203) with 10 receive events -
  a heavily used block, extreme in counts but labelled normal. These are the most unusual normal blocks; a stricter cut would
  remove them but also the 680 `E5x1 E22x1` detections (scaled 0.873).

**Missed anomalous blocks: 352.** All errors (Cell 20):

| Blocks | Share | Events present |
|---|---|---|
| 335 | 95.2 % | E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |
| 8 | 2.3 % | E5 E6 E9 E11 E16 E18 E21 E22 E25 E26 |
| 6 | 1.7 % | E2 E5 E6 E9 E11 E16 E18 E21 E22 E23 E25 E26 |
| 3 | 0.9 % | E5 E9 E11 E18 E22 E25 E26 |

9 distinct exact count patterns; scaled score median 0.715 (min 0.489, max 0.835).

Sample - main split, seed 0, FN: 352 in total, 15 shown (random sample).

| # | Block ID | True label | Rules matched | IF score | Scaled | IF flag | Events (count) |
|---|---|---|---|---|---|---|---|
| 1 | `blk_6842227413476077843` | Anomaly | - | 0.6414 | 0.683 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x4 |
| 2 | `blk_-2717866178651478` | Anomaly | - | 0.6514 | 0.704 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x4 E25x1 E26x4 |
| 3 | `blk_-4325926802112032542` | Anomaly | - | 0.6414 | 0.683 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x4 |
| 4 | `blk_-3938843529555795480` | Anomaly | - | 0.6514 | 0.704 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x4 E25x1 E26x4 |
| 5 | `blk_-3256307066588762852` | Anomaly | - | 0.6414 | 0.683 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x4 |
| 6 | `blk_-6115867225492564246` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 7 | `blk_-7866114937060013599` | Anomaly | - | 0.6414 | 0.683 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x4 |
| 8 | `blk_3196542247969442159` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 9 | `blk_2521483181569498059` | Anomaly | - | 0.6514 | 0.704 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x4 E25x1 E26x4 |
| 10 | `blk_-3676765808493952367` | Anomaly | - | 0.6952 | 0.796 | 1 | E5x5 E6x2 E9x3 E11x3 E16x2 E18x2 E21x5 E22x1 E23x3 E25x2 E26x6 |
| 11 | `blk_-1791865405548036877` | Anomaly | - | 0.5495 | 0.489 | 0 | E5x3 E9x3 E11x3 E18x1 E22x1 E25x1 E26x3 |
| 12 | `blk_4744503880275621932` | Anomaly | - | 0.6514 | 0.704 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x4 E25x1 E26x4 |
| 13 | `blk_-5800218764429991032` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 14 | `blk_-6006903518429671310` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |
| 15 | `blk_-8068794954759559483` | Anomaly | - | 0.6565 | 0.715 | 1 | E5x4 E6x1 E9x3 E11x3 E16x1 E18x1 E21x4 E22x1 E23x3 E25x1 E26x5 |

- **What the templates show:** in seed 0 the score-based hybrid keeps all rule detections and adds the 680 `E5x1 E22x1` blocks
  (scaled 0.873 >= 0.84). It misses the **335 re-replication anomalies with unusual counts** (scaled about 0.68-0.84, maximum 0.835,
  below the 0.84 cut, although Isolation Forest on its own flags the sampled ones) and the 3 blocks missed by every detector. The strict cut that removes
  most Isolation Forest false alarms also removes these anomalies: they score lower than the most unusual normal blocks above.

---

## 6. Answers to the open questions (Cell 21)

### Q1 (Chat 3 TODO, R3.4): do the extra false alarms of seeds 0, 1, 4 share one pattern? - **Yes.**
- Isolation Forest false alarms per seed on the main split: 2,677 / 2,677 / 510 / 510 / 2,677. Seeds 0, 1 and 4 have the
  **same set** of blocks, seeds 2 and 3 the same set, and the seed 2/3 set lies inside the seed 0 set.
- The 2,167 extra false alarms have **one single exact pattern**: `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3` (a complete, verified write
  without deletion). The same pattern occurs in **3,282 normal training blocks**.
- All 2,167 have the same score: seed 0 0.6052 vs threshold 0.5987 (flagged); seed 2 0.5701 vs threshold 0.5781 (not flagged).
- **Conclusion:** the interpretation in R3.4 is confirmed. Identical blocks get identical scores, so the seed decides whether one
  large group of 2,167 normal blocks lies above or below the threshold. This step-like effect explains the large sd of
  Isolation Forest precision and of the OR strategy on the main split.
- The 510 false alarms common to all seeds are mostly re-replication without deletion (389 + 76 + 20 blocks, 12 exact patterns);
  432 of the 510 have an exact pattern that also occurs in normal training blocks.

### Q2 (V1): why is "IF caught, rules missed" = 1,034 in every seed? - **They are the same 1,034 blocks.**
- The sets are identical in all five seeds (intersection 1,034).
- 680 blocks (65.8 %) are `E5x1 E22x1`; 335 (32.4 %) are re-replication with unusual counts; 12 exact patterns in total.
- **None** of the 1,034 exact patterns occurs in any normal training block. Their scores are high (seed 0: median 0.7318,
  min 0.6414) and far from the threshold, so every forest flags them. This is why the H1 numbers do not depend on the seed.
- The 3 anomalous blocks missed by both detectors share one pattern (`E5x3 E9x3 E11x3 E18x1 E22x1 E25x1 E26x3`), which also never
  occurs in normal training blocks but scores low (0.5495).

### Q3 (V2): why are seeds 1 and 3 weaker for the score-based hybrid? - **One group of 680 blocks crosses the cut.**
- Score-based alerts without a rule match per seed: 709 / 33 / 704 / 29 / 708.
- Of the 702 blocks added in seed 0 but not in seed 1, **680 are the single pattern `E5x1 E22x1`** (683 of the 702 are anomalous).
  The same 680 are also lost in seed 3.
- Seed 0: raw score 0.7318 -> scaled 0.873 (>= 0.84, alerted). Seed 1: raw score 0.7265 -> scaled 0.8337 (< 0.84, not alerted).
  The raw cut is 0.7160 in seed 0 and 0.7296 in seed 1 (D28). Both effects play a part: in seed 1 the group scores slightly lower
  **and** the cut is higher.
- In seed 3, the score-based hybrid also drops **92 rule detections**: all are R8_empty_packet blocks with one exact pattern
  (`E5x3 E9x3 E11x3 E13x3 E21x3 E22x1 E23x3 E26x3`), scaled score 0.0385, just below the cut for rule matches (0.04).
- **Conclusion:** the seed effect of the score-based hybrid has the same cause as Q1: large groups of identical blocks with one
  shared score, close to a fixed cut. The earlier estimate in V2 ("about 650-680 blocks") is now measured: 680 blocks.

---

## 7. What the error analysis shows overall (for Chapter 4)

1. **The two detectors fail on different kinds of anomaly.** The rules miss anomalies defined by **missing steps or unusual
   counts** (for example a write that stops after `E5 E22`); Isolation Forest misses anomalies defined by **one message whose
   text matters** (E20, E27, E13) in an otherwise normal block. This is why OR gains so much recall and AND loses so much.
2. **Errors come in large groups of identical blocks.** Most errors of every detector fall into a few exact count patterns
   (for example one pattern = 2,167 false alarms; one pattern = 680 anomalies). Any fixed cut on the Isolation Forest score
   therefore moves whole groups at once, which produces the step-like differences between seeds (Q1, Q3). A small change in a
   setting or seed can change hundreds or thousands of alerts.
3. **The same template can be normal or anomalous.** E20 ("Unexpected error ... BlockInfo not found") occurs in 1,140 missed
   anomalous blocks and in the rules' check-split false alarms. A keyword rule cannot separate the two; neither can count
   features alone.
4. **The score-based hybrid works because it treats the two signals differently:** it trusts the rule matches (precise on this
   data) and takes from Isolation Forest only the most extreme blocks. Its remaining errors are the anomalies that are less
   extreme than the most unusual normal blocks (335 re-replication anomalies) and the 24 most unusual normal blocks.
5. **Scope:** these are system failures in HDFS, not attacks. The findings concern the detection mechanism (rules, Isolation
   Forest, and how their decisions are combined).

## Open items

- [TODO: compare the share of the pattern `E2x1 E5x3 E9x3 E11x3 E22x1 E26x3` among normal blocks of the training and test periods
  before using the "no deletion near the end of the log" interpretation in Chapter 4 (Section 2).]
