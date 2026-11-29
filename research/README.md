# RepoNexus Research & Evaluation

This directory houses academic evaluation scripts and methodology for:
- **Experiment A:** Hybrid RAG (`app/engines/hybrid_rag.py`) combining BM25 + ChromaDB vector retrieval with Reciprocal Rank Fusion (RRF) and citation verification.
- **Experiment B:** ML defect prediction model comparison (`research/train_defect_model.py`: Logistic Regression, Decision Tree, Random Forest, Gradient Boosting) using time-aware / stratified splits.
- **Phase 1–6 Heuristic Baseline:** Deterministic maintenance risk heuristic (`app/engines/ml_maintenance.py`) and transparent maintenance priority ranking (`app/engines/reporting.py`).
