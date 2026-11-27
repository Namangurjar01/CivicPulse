# CivicPulse Machine Learning & Hotspot Intelligence Pipeline

This directory contains the machine learning, data processing, and spatial intelligence pipeline for **CivicPulse – India's Local Problem Intelligence Platform**.

> **Note on Phase 1:** In accordance with Part 1 project guidelines, no mock datasets or fake predictions have been generated, and no machine learning packages have been executed. The modules defined here establish the pipeline architecture for training, evaluation, and production inference.

---

## 🎯 Machine Learning Objectives

The CivicPulse intelligence system addresses three distinct urban civic challenges:

1. **Automatic Complaint Categorization & Department Routing (NLP):**
   - **Input:** Unstructured citizen complaint title and textual description (often containing informal vernacular phrasing or localized terms).
   - **Model:** TF-IDF text vectorization + Multiclass Classifier (Logistic Regression / Random Forest).
   - **Target Output:** Department (`ROADS`, `SANITATION`, `ELECTRICAL`, `WATER`) and Specific Category (`Pothole`, `Garbage Accumulation`, etc.).
   - **Impact:** Eliminates manual triage overhead and prevents complaints from languishing in the wrong department's inbox.

2. **Spatial Hotspot Clustering (DBSCAN):**
   - **Input:** Geospatial coordinates (Latitude, Longitude) and timestamps of reported complaints within rolling 14-day and 30-day windows.
   - **Algorithm:** Density-Based Spatial Clustering of Applications with Noise (DBSCAN) using physical metric distances ($\epsilon \approx 300\text{--}500\text{ meters}$, $\text{min\_samples} \ge 3$).
   - **Target Output:** High-density civic problem clusters representing acute localized infrastructure breakdown.
   - **Impact:** Alerts ward commissioners to systemic issues (e.g., recurring sewer blockages on a single road) rather than treating each complaint as an isolated incident.

3. **Ward Infrastructure Vulnerability Indexing:**
   - **Input:** Aggregated historical complaint frequency, average resolution SLA breach rate, ward density, and seasonal meteorological indicators (e.g., monsoon onset).
   - **Model:** Predictive regression / scoring model for ward-level infrastructure failure probability.
   - **Target Output:** Proactive maintenance recommendations for municipal resource allocation.

---

## 📂 Directory Layout & Responsibilities

```text
ml/
├── README.md               # ML system overview, algorithms, and technical roadmap
│
├── datasets/               # Data store (raw and processed, excluded from git)
│   ├── README.md           # Data schema specifications and governance guidelines
│   ├── raw/                # Unprocessed exports from database / municipal archives
│   └── processed/          # Normalized features, tokenized texts, and spatial arrays
│
├── preprocessing/          # Data cleaning, text normalization, and feature extraction
│   └── __init__.py         # Text cleaner, Indian localized stopwords, coordinate transformers
│
├── training/               # Training pipelines and cross-validation workflows
│   └── __init__.py         # Category classification pipeline and DBSCAN clustering runners
│
├── models/                 # Model registry and serialized artifacts
│   ├── README.md           # Model versioning, serialization formats (.joblib), metadata
│   └── .gitkeep
│
└── evaluation/             # Model validation, metrics calculation, and drift monitoring
    └── __init__.py         # F1-score, precision-recall curves, silhouette spatial scores
```

---

## 🔒 Data Privacy & Governance Guidelines

- **Zero PII in Training Corpora:** Datasets must strictly exclude citizen names, phone numbers, home addresses, and private contact info before preprocessing.
- **Geographic Anonymization:** Raw GPS points used for public predictive models can be snapped to 100-meter hexagonal grids to preserve residential anonymity.
- **Model Storage:** Trained artifacts are serialized using `joblib` or `pickle` and versioned with semantic timestamps.
