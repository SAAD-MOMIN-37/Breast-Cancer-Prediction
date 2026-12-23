"""Loads the trained ensemble once and runs inference."""

from __future__ import annotations

import pickle
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from .features import FEATURES, model_name

MODEL_LABELS = {"lr": "Logistic regression", "svm": "Support vector machine", "xgb": "XGBoost"}


def _load(path: Path) -> Any:
    with path.open("rb") as fh:
        return pickle.load(fh)  # Artefacts are produced by this project's own notebook.


@dataclass
class Ensemble:
    scaler: Any
    voting: Any
    columns: list[str]
    malignant_index: int

    @classmethod
    def load(cls, models_dir: Path) -> "Ensemble":
        scaler = _load(models_dir / "scaler.pkl")
        voting = _load(models_dir / "voting_classifier.pkl")
        encoder = _load(models_dir / "label_encoder.pkl")
        columns = list(_load(models_dir / "feature_names.pkl"))
        expected = [model_name(f) for f in FEATURES]
        if columns != expected:
            raise RuntimeError(f"feature_names.pkl does not match the API's feature order: {columns}")
        malignant_code = int(encoder.transform(["M"])[0])
        malignant_index = list(voting.classes_).index(malignant_code)
        return cls(scaler, voting, columns, malignant_index)

    def predict(self, values: dict[str, float]) -> dict[str, Any]:
        row = pd.DataFrame([[values[f] for f in FEATURES]], columns=self.columns)
        x = np.asarray(self.scaler.transform(row))
        names = getattr(self.voting, "feature_names_in_", None)
        if names is not None:  # the estimators were fitted on a named frame; give them one back
            x = pd.DataFrame(x, columns=names)
        p_malignant = float(np.asarray(self.voting.predict_proba(x))[0, self.malignant_index])
        parts = {
            key: float(est.predict_proba(x)[0, self.malignant_index])
            for key, est in zip(("lr", "svm", "xgb"), self.voting.estimators_)
        }
        malignant = p_malignant > 0.5
        return {
            "diagnosis": "Malignant" if malignant else "Benign",
            "confidence": p_malignant if malignant else 1 - p_malignant,
            "prob_benign": 1 - p_malignant,
            "prob_malignant": p_malignant,
            "models": [{"key": k, "name": MODEL_LABELS[k], "prob_malignant": v} for k, v in parts.items()],
        }
