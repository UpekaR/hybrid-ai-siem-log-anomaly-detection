# Rule set of the rule-based detector

Used by `notebooks/02_rules.ipynb` (Part B). Chosen in Chat 2 on 2026-11-30.

## Status: FROZEN (2026-11-30, before any test evaluation)

- The nine rules below were approved and frozen on 2026-11-30, **before** the rules were applied to the test part
  of either split. They must not be changed after test results are seen.
- Fingerprint (SHA-256 of the rule definitions `name`, `pattern`, `exclude` as compact JSON with sorted keys):
  `06e62329fc98bd83aaf8b6482846fff17b64cb95f3cebc3d9951f87eea740905`
- Cell 8 of the notebook recomputes this fingerprint and stops if the rules in the code differ from this file.
- Any later change needs a new rule set with a new name and fingerprint, a note in `notes/decisions.md`, and must be
  reported as a change made after seeing test results.

## How the rules work

- Each rule is a regular expression, matched **case-insensitively** against the text of the 29 event templates
  (`preprocessed/HDFS.log_templates.csv`). Some rules also have an exclusion pattern: a template that matches
  the exclusion is not matched by the rule.
- A template is matched by a rule if the pattern is found in it and the exclusion (if any) is not.
- A block is flagged as anomalous if **at least one** of its events (count > 0 in the event occurrence matrix)
  has a template that is matched by **any** rule.
- The rules are defined in code in Part B of the notebook. That cell prints which templates each rule matches,
  so this file can be checked against the code.

## How the rules were chosen

- Only the **training period of the main split** was used (402,542 blocks: 389,427 normal, 13,115 anomalous).
  Evidence: output of Cells 5-7 of `notebooks/02_rules.ipynb`, run in Google Colab on 2026-11-30.
- Starting point: general warning words that log monitoring rules often look for (Cell 6). Each word was kept,
  narrowed or dropped depending on how often the matched templates occur in normal and anomalous training blocks
  (Cell 5).
- Templates without a warning word were added as pattern rules if they occur in **no** normal training block (Cell 5).
- Test data and published descriptions of the HDFS anomaly types were **not** used (decisions D3, D8).

Columns in the tables: *normal* / *anomalous* = number of training blocks (main split) that contain the event at
least once, from Cell 5. Block-level counts per rule (a block can contain several matched events) are printed by
Part B.

## Rules

| Rule | Pattern (case-insensitive) | Exclusion | Templates matched | Reason |
|---|---|---|---|---|
| R1_exception | `exception` | `exception while serving` | E7, E10, E12, E14 | General warning word. The plain keyword also matches E4 ("Got exception while serving"), which occurs in 126,117 normal training blocks (32.4 % of normal), so E4 is excluded. The four remaining templates occur in 0 normal training blocks. |
| R2_failed | `fail` | - | E17 | General warning word. E17 occurs in 0 normal and 8 anomalous training blocks. |
| R3_timeout | `timed out\|timeout` | - | E29 | General warning word. E29 occurs in 0 normal and 39 anomalous training blocks. |
| R4_interrupted | `interrupt` | - | E8 | General warning word. E8 occurs in 0 normal and 24 anomalous training blocks. |
| R5_error | `error\|unexpected` | - | E20 | General warning words. E20 occurs in 3,721 anomalous training blocks (28.4 % of anomalous), the highest of all matched templates, and in 219 normal blocks (0.056 % of normal, 94.4 % anomaly share). Kept because it catches many anomalies for few false alarms; this is the main source of false alarms of the rule set. |
| R6_redundant_request | `redundant\|already existing` | - | E1, E27 | Duplicate-operation wording. E27: 3 normal, 713 anomalous; E1: 0 normal, 2 anomalous. |
| R7_not_in_any_file | `does not belong to any file` | - | E24, E28 | Wording that a block has no owner file. E28: 12 normal, 1,241 anomalous; E24: 0 normal, 4 anomalous. The shorter keyword `not` was not used because it is too general. |
| R8_empty_packet | `empty packet` | - | E13 | No warning word, but E13 occurs in 0 normal and 305 anomalous training blocks. |
| R9_unusual_block_operation | `reopen block\|changing block file offset` | - | E15, E19 | No warning word, but both occur in 0 normal training blocks (E15: 19 anomalous, E19: 2 anomalous). **Overfitting risk:** the rule rests on only 21 anomalous training blocks (E19 on 2) by per-template sum at the time of the freeze; the exact block count after the run is 20 (Cell 11). Zero false alarms in the training period does not guarantee zero false alarms in the test period. Kept because it costs nothing on the training data; its test false alarms are reported separately (Part B, rule firing table). |

Templates matched by at least one rule: E1, E7, E8, E10, E12, E13, E14, E15, E17, E19, E20, E24, E27, E28, E29
(15 of 29). This includes all 12 templates that occur in no normal training block.

### Exact block counts per rule in the training period (main split)

From Cell 11 of `notebooks/02_rules.ipynb` (run 2026-11-30, finished 06:19 UTC). These replace the per-template
sums above, which can count a block twice when it contains more than one template of a rule.

| Rule | Normal training blocks | Anomalous training blocks |
|---|---|---|
| R1_exception | 0 | 2,464 |
| R2_failed | 0 | 8 |
| R3_timeout | 0 | 39 |
| R4_interrupted | 0 | 24 |
| R5_error | 219 | 3,721 |
| R6_redundant_request | 3 | 715 |
| R7_not_in_any_file | 12 | 1,245 |
| R8_empty_packet | 0 | 305 |
| R9_unusual_block_operation | 0 | 20 |
| Whole rule set | 234 | 8,458 of 13,115 |

Test results and rule firing on the test parts: `notes/decisions.md`, section "Results of the rule-based detector".
This section was added after the run; the rule definitions and the fingerprint are unchanged.

## Candidates that were considered and not used

| Candidate | Templates | Why not used |
|---|---|---|
| `exception` without exclusion | E4 | E4 occurs in 32.4 % of normal training blocks; it would flag about one in three normal blocks. |
| `invalid` | E23 | Matches only because of the word "invalidSet". E23 occurs in 91.0 % of normal training blocks (routine clean-up). |
| `delete`, `deleting` | E20, E21, E23 | E21 and E23 are routine clean-up events (about 91 % of normal training blocks). E20 is already covered by R5. |
| `not` | E20, E24, E28 | Too general; the specific phrase in R7 is used instead. |
| Replication events | E6, E16, E18, E25 | No warning word; they occur together in about 1,287 normal training blocks (0.33 % of normal) and look like normal replication activity. |
| "Event is rare in normal training blocks" | 19 events (Cell 7) | A frequency-based rule, not a keyword or pattern rule on the template text. Rejected to keep the rule-based detector close to analyst-written SIEM rules. |
| "Expected event is missing" | E9, E11, E26 | These occur in 100 % of normal but only about 64 % of anomalous training blocks. A missing event cannot be expressed as "any event matches a rule". Recorded as a limitation of the rule-based detector. |

## Known limits (from the training period)

- Zero false alarms in the training period does not mean zero false alarms in the test period. This applies to
  every rule with 0 normal training blocks (R1-R4, R8, R9), and most strongly to R9 (small support).

- 2,270 of 13,115 anomalous training blocks (17.3 %) contain none of the 19 events that are rare in normal blocks
  (Cell 7). No rule of this rule set can flag them; they contain only common events.
- The training labels were used to choose the rules (allowed by the method). Results on the training period are
  therefore optimistic; only test results are reported as performance.
- According to the Loghub HDFS readme, the labels were made by manual labelling with handcrafted rules (decision D8).
  If those rules looked at similar templates, keyword rules may score high on this dataset. To be discussed as a
  limitation.
