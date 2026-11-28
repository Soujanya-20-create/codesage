import numpy as np


class MaintenanceRiskScorer:
    # shortcut: deterministic weighted heuristic calibrated on feature ranges,
    # upgrade to trained sklearn model after labeled dataset acquisition
    WEIGHTS = np.array([0.25, 0.35, 0.25, 0.15], dtype=float)

    def compute_risk_score(
        self,
        loc: int,
        cyclomatic_complexity: float,
        churn_score: float,
        maintainability_index: float | None,
    ) -> float:
        loc_norm = min(max(loc, 0) / 500.0, 1.0)
        cc_norm = min(max(cyclomatic_complexity, 1.0) / 25.0, 1.0)
        churn_norm = min(max(churn_score, 0.0) / 200.0, 1.0)
        if maintainability_index is not None:
            clamped = min(max(maintainability_index, 0.0), 100.0)
            mi_risk = (100.0 - clamped) / 100.0
        else:
            mi_risk = 0.35

        features = np.array([loc_norm, cc_norm, churn_norm, mi_risk], dtype=float)
        score = float(np.clip(np.dot(features, self.WEIGHTS), 0.0, 1.0))
        assert 0.0 <= score <= 1.0
        return round(score, 4)

    @staticmethod
    def classify_risk(score: float) -> str:
        if score >= 0.7:
            return "high"
        if score >= 0.4:
            return "medium"
        return "low"

    def score_files(self, file_metrics: list[dict]) -> list[dict]:
        for item in file_metrics:
            score = self.compute_risk_score(
                loc=item["loc"],
                cyclomatic_complexity=item["cyclomatic_complexity"],
                churn_score=item.get("churn_score", 0.0),
                maintainability_index=item.get("maintainability_index"),
            )
            item["maintenance_risk_score"] = score
            item["risk_label"] = self.classify_risk(score)
        return file_metrics
