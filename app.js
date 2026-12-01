/*
  Alert viewer for the thesis "Experimental Evaluation of a Hybrid Rule-Based and
  Machine Learning Approach to Log Anomaly Detection in SIEM Systems".

  What this script does:
  1. Downloads results/metrics.csv and results/alerts.json from the same website
     (GitHub Pages) with fetch(). Nothing is sent anywhere.
  2. Fills the detector and split selectors.
  3. Draws the metrics table, the confusion matrices and the alert list for the
     selected detector and split.
  4. Runs the cost calculator: total cost = FN x cost of a miss + FP x cost of a
     false alarm, for every detector, and highlights the cheapest per split.
     The user can load their own metrics CSV; it is read with FileReader inside
     the browser and never uploaded.

  The page runs no detection. It only displays results and calculates costs.
*/

"use strict";

// ---------- Fixed settings ----------

const METRICS_URL = "results/metrics.csv";
const ALERTS_URL = "results/alerts.json";
const PAGE_SIZE = 100; // alerts shown per page

// Readable names for the detector and split codes used in the result files.
const DETECTOR_NAMES = {
  rules: "Rules",
  isolation_forest: "Isolation Forest",
  hybrid_or: "Hybrid OR",
  hybrid_and: "Hybrid AND",
  hybrid_score: "Hybrid score-based",
};
const SPLIT_NAMES = {
  main: "Main split (chronological 70/30)",
  check: "Check split (stratified random 70/30)",
};

// Columns that metrics.csv must have (decision D30 in notes/decisions.md).
const REQUIRED_METRICS_COLUMNS = [
  "detector", "split", "n_seeds", "seeds", "n_test_blocks", "n_anomalous", "n_normal",
  "TP", "TP_sd", "FP", "FP_sd", "TN", "TN_sd", "FN", "FN_sd",
  "precision", "precision_sd", "recall", "recall_sd", "f1", "f1_sd",
  "fpr", "fpr_sd", "false_alarms_per_10k_normal", "false_alarms_per_10k_normal_sd",
  "bonus", "threshold",
];
// The calculator only needs these columns, so a user's own file needs only these.
const REQUIRED_CALC_COLUMNS = ["detector", "split", "FN", "FP"];

// ---------- State ----------

const state = {
  metrics: [],        // rows of results/metrics.csv (values kept as the original text)
  alerts: null,       // content of results/alerts.json
  calcRows: [],       // rows used by the calculator (repository file or the user's file)
  calcSource: "",     // where calcRows came from
  detector: "hybrid_score",
  split: "main",
  filter: "all",
  search: "",
  page: 0,
  openBlock: null,    // block ID whose details are open in the alert list
};

// ---------- Small helpers ----------

// Create a DOM element. Text is always set with textContent, so text from the
// data files is never interpreted as HTML.
function el(tag, props, children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (key === "text") node.textContent = value;
      else if (key === "className") node.className = value;
      else node.setAttribute(key, value);
    }
  }
  for (const child of children || []) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function $(id) {
  return document.getElementById(id);
}

function detectorName(code) {
  return DETECTOR_NAMES[code] || code;
}

function splitName(code) {
  return SPLIT_NAMES[code] || code;
}

// "value ± sd" exactly as written in the CSV; only the value if sd is NA or empty.
function withSd(row, column) {
  const value = row[column];
  const sd = row[column + "_sd"];
  if (sd === undefined || sd === "" || sd === "NA") return value;
  return value + " ± " + sd;
}

// Format a computed cost for display (at most 2 decimals, thousands separators).
function formatCost(x) {
  return x.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// ---------- CSV reading ----------

// Turns CSV text into a list of objects, one per row, keyed by the header names.
// Handles quoted fields, commas inside quotes, Windows line endings (\r\n) and a
// byte-order mark at the start (Excel adds one when it saves a CSV).
// Values stay as text, so the page can show them exactly as in the file.
function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const records = [];
  let record = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      record.push(field); field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      record.push(field); field = "";
      records.push(record); record = [];
    } else {
      field += c;
    }
  }
  if (field !== "" || record.length > 0) { record.push(field); records.push(record); }

  // Drop empty lines.
  const nonEmpty = records.filter(r => !(r.length === 1 && r[0].trim() === ""));
  if (nonEmpty.length === 0) return { header: [], rows: [] };
  const header = nonEmpty[0].map(h => h.trim());
  const rows = nonEmpty.slice(1).map(r => {
    const obj = {};
    header.forEach((h, idx) => { obj[h] = (r[idx] === undefined ? "" : r[idx].trim()); });
    return obj;
  });
  return { header, rows };
}

function missingColumns(header, required) {
  return required.filter(col => !header.includes(col));
}

// ---------- Loading the two result files ----------

async function loadData() {
  const status = $("load-status");
  try {
    const [metricsResponse, alertsResponse] = await Promise.all([
      fetch(METRICS_URL, { cache: "no-cache" }),
      fetch(ALERTS_URL, { cache: "no-cache" }),
    ]);
    if (!metricsResponse.ok) throw new Error(METRICS_URL + ": HTTP " + metricsResponse.status);
    if (!alertsResponse.ok) throw new Error(ALERTS_URL + ": HTTP " + alertsResponse.status);

    const metricsText = await metricsResponse.text();
    const parsed = parseCsv(metricsText);
    const missing = missingColumns(parsed.header, REQUIRED_METRICS_COLUMNS);
    if (missing.length > 0) throw new Error(METRICS_URL + " is missing columns: " + missing.join(", "));

    state.metrics = parsed.rows;
    state.alerts = await alertsResponse.json();
    state.calcRows = parsed.rows;
    state.calcSource = METRICS_URL + " (from the repository)";
  } catch (err) {
    status.className = "status error";
    let message = "Could not load the result files. " + err.message + ".";
    if (location.protocol === "file:") {
      message += " The page was opened directly from the disk (file://), where browsers block reading other files. " +
        "Open it through GitHub Pages, or start a local web server in the repository folder (python -m http.server) and open http://localhost:8000.";
    }
    status.textContent = message;
    return;
  }

  status.hidden = true;
  $("content").hidden = false;
  setupControls();
  renderAll();
  renderCalculator();
  renderFooter();
}

// ---------- Selectors ----------

function setupControls() {
  // Detectors and splits in the order they appear in metrics.csv.
  const detectors = [...new Set(state.metrics.map(r => r.detector))];
  const splits = [...new Set(state.metrics.map(r => r.split))];

  const selDetector = $("sel-detector");
  detectors.forEach(d => selDetector.appendChild(el("option", { value: d, text: detectorName(d) })));
  const selSplit = $("sel-split");
  splits.forEach(s => selSplit.appendChild(el("option", { value: s, text: splitName(s) })));

  if (!detectors.includes(state.detector)) state.detector = detectors[0];
  if (!splits.includes(state.split)) state.split = splits[0];
  selDetector.value = state.detector;
  selSplit.value = state.split;

  selDetector.addEventListener("change", () => { state.detector = selDetector.value; resetAlertView(); renderAll(); });
  selSplit.addEventListener("change", () => { state.split = selSplit.value; resetAlertView(); renderAll(); });

  $("alert-filter").addEventListener("change", e => { state.filter = e.target.value; state.page = 0; renderAlerts(); });
  $("alert-search").addEventListener("input", e => { state.search = e.target.value.trim(); state.page = 0; renderAlerts(); });
  $("page-prev").addEventListener("click", () => { state.page--; renderAlerts(); });
  $("page-next").addEventListener("click", () => { state.page++; renderAlerts(); });

  $("cost-miss").addEventListener("input", renderCalculator);
  $("cost-fa").addEventListener("input", renderCalculator);
  $("metrics-file").addEventListener("change", onFileChosen);
  $("reset-file").addEventListener("click", resetCalcFile);
}

function resetAlertView() {
  state.page = 0;
  state.openBlock = null;
}

// Selecting from the metrics table (click on a row) also updates the selectors.
function select(detector, split) {
  state.detector = detector;
  state.split = split;
  $("sel-detector").value = detector;
  $("sel-split").value = split;
  resetAlertView();
  renderAll();
}

function renderAll() {
  const desc = state.alerts.meta && state.alerts.meta.detectors ? state.alerts.meta.detectors[state.detector] : "";
  $("detector-desc").textContent = desc || "";
  renderMetricsTable();
  renderConfusion();
  renderAlerts();
}

// ---------- Metrics table ----------

function renderMetricsTable() {
  const table = $("metrics-table");
  table.replaceChildren();
  const columns = [
    ["Detector", r => detectorName(r.detector)],
    ["Split", r => r.split],
    ["Seeds", r => r.seeds],
    ["Test blocks", r => r.n_test_blocks],
    ["Anomalous", r => r.n_anomalous],
    ["Normal", r => r.n_normal],
    ["TP", r => withSd(r, "TP")],
    ["FP", r => withSd(r, "FP")],
    ["TN", r => withSd(r, "TN")],
    ["FN", r => withSd(r, "FN")],
    ["Precision", r => withSd(r, "precision")],
    ["Recall", r => withSd(r, "recall")],
    ["F1-score", r => withSd(r, "f1")],
    ["FPR", r => withSd(r, "fpr")],
    ["False alarms per 10,000 normal", r => withSd(r, "false_alarms_per_10k_normal")],
    ["Bonus / threshold", r => (r.bonus === "NA" && r.threshold === "NA") ? "NA" : r.bonus + " / " + r.threshold],
  ];
  table.appendChild(el("thead", null, [el("tr", null, columns.map(c => el("th", { scope: "col", text: c[0] })))]));
  const tbody = el("tbody");
  state.metrics.forEach(r => {
    const selected = r.detector === state.detector && r.split === state.split;
    const tr = el("tr", { className: "clickable" + (selected ? " selected" : ""), title: "Click to select this detector and split" },
      columns.map(c => el("td", { text: c[1](r) })));
    tr.addEventListener("click", () => select(r.detector, r.split));
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
}

// ---------- Confusion matrices ----------

function currentMetricsRow() {
  return state.metrics.find(r => r.detector === state.detector && r.split === state.split);
}

function drawConfusion(table, tp, fn, fp, tn) {
  table.replaceChildren();
  table.appendChild(el("thead", null, [el("tr", null, [
    el("th", { text: "" }),
    el("th", { scope: "col", text: "predicted Anomaly" }),
    el("th", { scope: "col", text: "predicted Normal" }),
  ])]));
  table.appendChild(el("tbody", null, [
    el("tr", null, [
      el("th", { scope: "row", text: "true Anomaly" }),
      el("td", { className: "cell-good" }, [el("span", { className: "cm-label", text: "TP" }), tp]),
      el("td", { className: "cell-bad" }, [el("span", { className: "cm-label", text: "FN (missed)" }), fn]),
    ]),
    el("tr", null, [
      el("th", { scope: "row", text: "true Normal" }),
      el("td", { className: "cell-bad" }, [el("span", { className: "cm-label", text: "FP (false alarm)" }), fp]),
      el("td", { className: "cell-good" }, [el("span", { className: "cm-label", text: "TN" }), tn]),
    ]),
  ]));
}

function renderConfusion() {
  const row = currentMetricsRow();
  const name = detectorName(state.detector) + ", " + state.split + " split";
  const usesSeeds = row && row.n_seeds !== "1";

  // Left: results/metrics.csv (mean ± sd over 5 seeds, or the single result for the rules).
  $("cm-mean-caption").textContent = usesSeeds
    ? name + " – mean ± standard deviation over seeds " + row.seeds
    : name + " – single result (deterministic, no seed)";
  if (row) drawConfusion($("cm-mean"), withSd(row, "TP"), withSd(row, "FN"), withSd(row, "FP"), withSd(row, "TN"));

  // Right: alerts.json, seed-0 confusion matrix that belongs to the alert list.
  const seed = state.alerts.meta.alert_seed;
  const conf = (state.alerts.alert_list_confusion[state.split] || {})[state.detector];
  $("cm-seed-caption").textContent = usesSeeds
    ? name + " – seed " + seed + " only (the run behind the alert list below)"
    : name + " – the same single result (used for the alert list below)";
  if (conf) drawConfusion($("cm-seed"), String(conf.TP), String(conf.FN), String(conf.FP), String(conf.TN));
  else $("cm-seed").replaceChildren(el("tbody", null, [el("tr", null, [el("td", { text: "NA" })])]));
}

// ---------- Alert list ----------

function currentAlerts() {
  return ((state.alerts.alerts[state.split] || {})[state.detector]) || [];
}

// Reason why the selected detector raised this alert.
// Row format: [block_id, true_label, flagged_by, matched_rules, if_score, if_score_scaled, combined_score]
function alertReason(row) {
  const [, , flaggedBy, matchedRules, ifScore, scaled, combined] = row;
  const rules = matchedRules ? matchedRules.split(";").join(", ") : "";
  const ifThreshold = state.alerts.meta.if_threshold_seed0 ? state.alerts.meta.if_threshold_seed0[state.split] : null;
  const ifText = "Isolation Forest score " + ifScore + (ifThreshold !== null && ifThreshold !== undefined ? " > threshold " + ifThreshold : "");

  if (state.detector === "hybrid_score") {
    const p = state.alerts.meta.score_hybrid || {};
    if (rules) {
      return "Rule match (" + rules + "): scaled IF score " + scaled + " + bonus " + p.bonus.toFixed(2) +
        " = " + combined + " ≥ " + p.threshold.toFixed(2);
    }
    return "No rule match: scaled IF score " + scaled + " = " + combined + " ≥ " + p.threshold.toFixed(2);
  }
  if (flaggedBy === "rules") return "Rule match: " + rules;
  if (flaggedBy === "isolation_forest") return ifText;
  if (flaggedBy === "both") return "Rule match: " + rules + " + " + ifText;
  return flaggedBy;
}

function filteredAlerts() {
  const search = state.search.toLowerCase();
  return currentAlerts().filter(r => {
    if (state.filter === "tp" && r[1] !== 1) return false;
    if (state.filter === "fp" && r[1] !== 0) return false;
    if (search && !r[0].toLowerCase().includes(search)) return false;
    return true;
  });
}

function renderAlerts() {
  const meta = state.alerts.meta;
  const all = currentAlerts();
  const row = currentMetricsRow();
  const usesSeeds = row && row.n_seeds !== "1";

  // Note about the seed (decision D34): alert list = seed 0, metrics table = 5-seed mean.
  $("seed-note").textContent = usesSeeds
    ? "This list uses Isolation Forest seed " + meta.alert_seed + " only, because a list for every seed would be too large. " +
      "The metrics table above is the mean over seeds 0–4, so the number of alerts here (" + all.length.toLocaleString("en-US") +
      ") is not the same as TP + FP in the metrics table. The seed-" + meta.alert_seed + " confusion matrix above matches this list."
    : "The rules are deterministic (no seed). This list contains every alert of the rules on this test part.";

  const rows = filteredAlerts();
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  if (state.page >= pages) state.page = pages - 1;
  if (state.page < 0) state.page = 0;
  const start = state.page * PAGE_SIZE;
  const pageRows = rows.slice(start, start + PAGE_SIZE);

  const tp = all.filter(r => r[1] === 1).length;
  $("alert-count").textContent = all.length.toLocaleString("en-US") + " alerts in total (" +
    tp.toLocaleString("en-US") + " true anomalies, " + (all.length - tp).toLocaleString("en-US") + " false alarms); " +
    rows.length.toLocaleString("en-US") + " shown by the filter.";

  const table = $("alert-table");
  table.replaceChildren();
  table.appendChild(el("thead", null, [el("tr", null, [
    el("th", { scope: "col", text: "#" }),
    el("th", { scope: "col", text: "Block ID" }),
    el("th", { scope: "col", text: "True label" }),
    el("th", { scope: "col", text: "Flagged by" }),
    el("th", { scope: "col", text: "Reason" }),
  ])]));
  const tbody = el("tbody");
  const labels = meta.true_label_values || { "1": "Anomaly", "0": "Normal" };
  pageRows.forEach((r, i) => {
    const isAnomaly = r[1] === 1;
    const tr = el("tr", { className: "clickable" + (state.openBlock === r[0] ? " open" : ""), title: "Click to show events and log lines" }, [
      el("td", { text: String(start + i + 1) }),
      el("td", { className: "mono", text: r[0] }),
      el("td", null, [el("span", { className: "badge " + (isAnomaly ? "badge-tp" : "badge-fp"),
        text: labels[String(r[1])] + (isAnomaly ? " (TP)" : " (FP)") })]),
      el("td", { text: r[2] === "isolation_forest" ? "Isolation Forest" : r[2] === "rules" ? "rules" : "both" }),
      el("td", { text: alertReason(r) }),
    ]);
    tr.addEventListener("click", () => {
      state.openBlock = state.openBlock === r[0] ? null : r[0];
      renderAlerts();
    });
    tbody.appendChild(tr);
    if (state.openBlock === r[0]) tbody.appendChild(blockDetails(r[0]));
  });
  if (pageRows.length === 0) {
    tbody.appendChild(el("tr", null, [el("td", { colspan: "5", text: "No alerts match the filter." })]));
  }
  table.appendChild(tbody);

  $("page-info").textContent = "Page " + (state.page + 1) + " of " + pages;
  $("page-prev").disabled = state.page === 0;
  $("page-next").disabled = state.page >= pages - 1;
}

// Extra row with the events of a block (with their templates) and example log lines.
function blockDetails(blockId) {
  const info = state.alerts.blocks[blockId];
  const templates = state.alerts.meta.templates || {};
  const box = el("div", { className: "details" });
  if (!info) {
    box.appendChild(el("p", { text: "No details for this block." }));
  } else {
    box.appendChild(el("h3", { text: "Events in the block (event type × count)" }));
    const list = el("ul", { className: "events" });
    info.events.split(" ").filter(Boolean).forEach(token => {
      const [eventId, count] = token.split("x");
      list.appendChild(el("li", null, [
        el("span", { className: "mono", text: eventId + " × " + count }),
        " – " + (templates[eventId] || "template not listed"),
      ]));
    });
    box.appendChild(list);
    box.appendChild(el("h3", { text: "Example log lines from HDFS.log (up to " + state.alerts.meta.log_lines_per_block + ")" }));
    if (info.log_lines && info.log_lines.length > 0) {
      box.appendChild(el("pre", { className: "log", text: info.log_lines.join("\n") }));
    } else {
      box.appendChild(el("p", { text: "No log lines available." }));
    }
  }
  return el("tr", { className: "details-row" }, [el("td", { colspan: "5" }, [box])]);
}

// ---------- Cost calculator ----------

// Reads a cost input. Returns a number >= 0, or null if the input is empty or invalid.
function readCost(id) {
  const raw = $(id).value.trim();
  if (raw === "") return null;
  const x = Number(raw);
  if (!Number.isFinite(x) || x < 0) return null;
  return x;
}

// Converts a CSV value to a number; NA, empty or invalid values give null.
function toNumber(text) {
  if (text === undefined || text === "" || text.toUpperCase() === "NA") return null;
  const x = Number(text);
  return Number.isFinite(x) ? x : null;
}

function renderCalculator() {
  const table = $("calc-table");
  const errorBox = $("calc-error");
  $("calc-source").textContent = "Metrics used by the calculator: " + state.calcSource;

  const costMiss = readCost("cost-miss");
  const costFa = readCost("cost-fa");
  table.replaceChildren();
  if (costMiss === null || costFa === null) {
    errorBox.hidden = false;
    errorBox.textContent = "Please enter both costs as numbers of 0 or more.";
    return;
  }
  if (!errorBox.dataset.fileError) errorBox.hidden = true;

  const rows = state.calcRows;
  const splits = [...new Set(rows.map(r => r.split))];
  const detectors = [...new Set(rows.map(r => r.detector))];

  // Total cost for every detector and split.
  const cost = {};   // cost[split][detector] = { fn, fp, total } (total null if FN or FP is NA)
  const cheapest = {}; // cheapest[split] = lowest total
  splits.forEach(s => {
    cost[s] = {};
    let best = null;
    rows.filter(r => r.split === s).forEach(r => {
      const fn = toNumber(r.FN);
      const fp = toNumber(r.FP);
      const total = (fn === null || fp === null) ? null : fn * costMiss + fp * costFa;
      cost[s][r.detector] = { fnText: r.FN, fpText: r.FP, total };
      if (total !== null && (best === null || total < best)) best = total;
    });
    cheapest[s] = best;
  });
  // Two totals count as equal if they differ only by floating-point rounding.
  const isCheapest = (total, best) =>
    total !== null && best !== null && Math.abs(total - best) <= 1e-9 * Math.max(1, Math.abs(best));

  // Header: one group of columns (FN, FP, total cost) per split.
  const head1 = el("tr", null, [el("th", { rowspan: "2", scope: "col", text: "Detector" })]);
  const head2 = el("tr");
  splits.forEach(s => {
    head1.appendChild(el("th", { colspan: "3", scope: "colgroup", text: splitName(s) }));
    head2.appendChild(el("th", { scope: "col", text: "FN (missed)" }));
    head2.appendChild(el("th", { scope: "col", text: "FP (false alarms)" }));
    head2.appendChild(el("th", { scope: "col", text: "Total cost" }));
  });
  table.appendChild(el("thead", null, [head1, head2]));

  const tbody = el("tbody");
  detectors.forEach(d => {
    const tr = el("tr", null, [el("th", { scope: "row", text: detectorName(d) })]);
    splits.forEach(s => {
      const c = cost[s][d];
      if (!c) {
        tr.appendChild(el("td", { colspan: "3", text: "not in file" }));
        return;
      }
      const best = isCheapest(c.total, cheapest[s]);
      tr.appendChild(el("td", { text: c.fnText }));
      tr.appendChild(el("td", { text: c.fpText }));
      tr.appendChild(el("td", { className: best ? "cheapest" : "" },
        [c.total === null ? "NA" : formatCost(c.total), best ? el("span", { className: "cheapest-tag", text: " cheapest" }) : null]));
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
}

// The user chose a CSV file on their own computer: read it in the browser (FileReader).
function onFileChosen(event) {
  const file = event.target.files[0];
  if (!file) return;
  const errorBox = $("calc-error");
  const reader = new FileReader();
  reader.onload = () => {
    const parsed = parseCsv(String(reader.result));
    const missing = missingColumns(parsed.header, REQUIRED_CALC_COLUMNS);
    if (parsed.rows.length === 0 || missing.length > 0) {
      errorBox.dataset.fileError = "1";
      errorBox.hidden = false;
      errorBox.textContent = "The file \"" + file.name + "\" cannot be used: " +
        (parsed.rows.length === 0 ? "it has no data rows." : "it is missing the columns " + missing.join(", ") + ".") +
        " The calculator still uses the previous metrics.";
      return;
    }
    delete errorBox.dataset.fileError;
    errorBox.hidden = true;
    state.calcRows = parsed.rows;
    state.calcSource = "\"" + file.name + "\" (read from your computer, not uploaded)";
    $("reset-file").hidden = false;
    renderCalculator();
  };
  reader.onerror = () => {
    errorBox.dataset.fileError = "1";
    errorBox.hidden = false;
    errorBox.textContent = "The file could not be read.";
  };
  reader.readAsText(file);
}

function resetCalcFile() {
  state.calcRows = state.metrics;
  state.calcSource = METRICS_URL + " (from the repository)";
  $("metrics-file").value = "";
  $("reset-file").hidden = true;
  delete $("calc-error").dataset.fileError;
  $("calc-error").hidden = true;
  renderCalculator();
}

// ---------- Light / dark mode ----------
// Without a choice, the page follows the computer's setting (CSS media query).
// The button sets data-theme="light" or "dark" on <html> and remembers the
// choice in this browser (localStorage). Nothing is sent anywhere.

const THEME_KEY = "alert-viewer-theme";

function currentTheme() {
  const chosen = document.documentElement.getAttribute("data-theme");
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function updateThemeButton() {
  const button = $("theme-toggle");
  const dark = currentTheme() === "dark";
  button.textContent = dark ? "Light mode" : "Dark mode";
  button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
}

function setupTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") document.documentElement.setAttribute("data-theme", saved);
  } catch (e) { /* storage blocked: the page still works, the choice is just not remembered */ }

  $("theme-toggle").addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* not remembered */ }
    updateThemeButton();
  });
  // If the computer's setting changes and the user has not chosen, update the button text.
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", updateThemeButton);
  }
  updateThemeButton();
}

// ---------- Footer ----------

function renderFooter() {
  const m = state.alerts.meta;
  $("footer").replaceChildren(
    el("p", { text: "Data: results/metrics.csv (made by notebooks/04_hybrid_evaluation.ipynb) and results/alerts.json (made by " +
      m.made_by + ", " + m.created_utc + "). Dataset: " + m.dataset + "." }),
    el("p", { text: "This page runs no detection. It only displays the results of the notebooks and calculates costs from them. It never sends data anywhere." }),
  );
}

setupTheme();
loadData();
