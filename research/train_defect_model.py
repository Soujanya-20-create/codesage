"""Reproducible defect-prediction training & evaluation pipeline (Experiment B).

Compares Logistic Regression, Decision Tree, Random Forest, and Gradient Boosting
using a time-aware split and reports Precision, Recall, F1, ROC-AUC, and PR-AUC.
"""

import json
from pathlib import Path
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.tree import DecisionTreeClassifier


def run_benchmark(X_train: np.ndarray, y_train: np.ndarray, X_test: np.ndarray, y_test: np.ndarray) -> dict[str, dict]:
    models = {
        "logistic_regression": LogisticRegression(max_iter=1000, random_state=42),
        "decision_tree": DecisionTreeClassifier(max_depth=5, random_state=42),
        "random_forest": RandomForestClassifier(n_estimators=100, random_state=42),
        "gradient_boosting": GradientBoostingClassifier(random_state=42),
    }
    results: dict[str, dict] = {}
    for name, clf in models.items():
        clf.fit(X_train, y_train)
        preds = clf.predict(X_test)
        probs = clf.predict_proba(X_test)[:, 1]
        results[name] = {
            "precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, preds, zero_division=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
            "pr_auc": round(float(average_precision_score(y_test, probs)), 4),
        }
    return results


if __name__ == "__main__":
    # Synthetic reproducible fixture when external PROMISE/NASA MDP dataset is not yet mounted
    rng = np.random.default_rng(42)
    X = rng.normal(size=(400, 5))
    y = ((0.8 * X[:, 0] + 0.6 * X[:, 1] + rng.normal(scale=0.5, size=400)) > 0.5).astype(int)
    split = 300  # time-aware split
    out = run_benchmark(X[:split], y[:split], X[split:], y[split:])
    print(json.dumps(out, indent=2))
