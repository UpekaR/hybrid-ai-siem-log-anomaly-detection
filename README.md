
# 🔐 Hybrid SIEM Log Anomaly Detection

### Combining Rule-Based Detection and Machine Learning for Smarter Log Analysis

**Bachelor's Thesis | Information Systems | Riga Nordic University**

![Status](https://img.shields.io/badge/Status-In%20Development-blue)
![Python](https://img.shields.io/badge/Python-Machine%20Learning-yellow)
![Research](https://img.shields.io/badge/Type-Academic%20Research-purple)

---

## 📌 About the Project

Modern IT systems generate enormous amounts of log data. Identifying unusual events within these logs is essential for effective system monitoring.

Traditional rule-based detection identifies events matching predefined patterns, while machine learning can recognize unusual behavior that existing rules may overlook.

**But what happens when we combine both approaches?**

This research explores that question by developing and experimentally evaluating a hybrid log anomaly detection approach for Security Information and Event Management (SIEM) systems.

The goal is to understand whether combining rule-based monitoring with machine learning improves anomaly detection and how different combination strategies affect false alarms and missed anomalies.

## 🎯 Research ObjectivesS

- Develop a rule-based log anomaly detector.
- Implement an Isolation Forest machine learning detector.
- Combine both detectors using three hybrid strategies.
- Evaluate detection performance using established metrics.
- Develop an interactive web-based alert viewer.
- Explore the trade-offs between missed anomalies and false alarms.

## 🧠 Detection Approaches

Five approaches will be compared:

| Approach | Description |
|---|---|
| **Rule-Based** | Identifies anomalies using predefined keywords and patterns |
| **Isolation Forest** | Detects unusual patterns using unsupervised machine learning |
| **Hybrid OR** | Flags an anomaly when either detector identifies it |
| **Hybrid AND** | Flags an anomaly when both detectors agree |
| **Hybrid Score-Based** | Combines anomaly scores and rule matches to make a decision |

Performance will be measured using **precision, recall, F1-score, and false-positive metrics**.

## 📊 Dataset

The research uses the publicly available **Loghub HDFS_v1 dataset**, containing Hadoop Distributed File System logs with labelled normal and anomalous data blocks.

**Dataset Source:** [Loghub GitHub Repository](https://github.com/logpai/loghub)

> **Research Scope:** The dataset represents system failures rather than confirmed cyberattacks. This project evaluates anomaly detection methods and does not claim to identify specific cyberattacks.

## 🛠️ Technologies

- **Python** — Data processing and experimental implementation
- **Scikit-learn** — Isolation Forest
- **Pandas & NumPy** — Data analysis
- **Matplotlib** — Results visualization
- **Google Colab** — Reproducible experiments
- **HTML, CSS & JavaScript** — Interactive alert viewer
- **GitHub Pages** — Web hosting

## 🖥️ Interactive Alert Viewer

A web-based interface is planned to help users explore and compare detection results.

The viewer will include:

- Detection strategy selection
- Performance metrics and confusion matrices
- Alert details and detection reasons
- Comparison of false alarms and missed anomalies
- An interactive cost calculator to help select a suitable detection strategy

The viewer will be published using GitHub Pages.

## 🔬 Research Outcomes

This project aims to provide:

1. A reproducible comparison of rule-based, machine learning, and hybrid detection approaches.
2. An experimental evaluation of three alert-combination strategies.
3. An interactive tool for exploring detection results.
4. Practical recommendations based on detection performance and the relative cost of errors.

Results and conclusions will be added as the experiments are completed.

## 🚀 Project Progress

**Status: In Development**

The project is being developed as part of a bachelor's thesis.

Source code, experimental notebooks, evaluation results, and the web-based viewer will be added throughout the research process.

## 🎓 Academic Information

**Research Title:** Experimental Evaluation of a Hybrid Rule-Based and Machine Learning Approach to Log Anomaly Detection in SIEM Systems

**Researcher:** Upeka Rathnayaka

**Academic Supervisor:** Professor Natalia Zamorskaia

**Degree Programme:** Professional Bachelor's Degree in Information Systems

**Institution:** Riga Nordic University, Latvia

---

*Exploring how traditional detection rules and machine learning can work together to make system log monitoring more effective.*
