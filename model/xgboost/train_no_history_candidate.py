"""Train and compare a store-session candidate without history rate inputs.

This is an offline benchmark on the same completed-session UCI dataset and split
as ``tracker_compatible_model.pkl``. It is not an active-session model and is
never written to the artifact path used by the backend.

Run from the repository root:
    python model/xgboost/train_no_history_candidate.py
"""
import json
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, log_loss, precision_score, recall_score
from sklearn.model_selection import train_test_split

import train_tracker_model as trainer


ROOT = Path(__file__).resolve().parents[2]
DATA_PATH = ROOT / "model" / "online_shoppers_intention.csv"
BASELINE_PATH = ROOT / "model" / "xgboost" / "tracker_compatible_model.pkl"
OUTPUT_PATH = ROOT / "model" / "xgboost" / "no_history_candidate.pkl"
REPORT_PATH = ROOT / "model" / "xgboost" / "no_history_candidate_metrics.json"
FEATURE_NAMES = [name for name in trainer.FEATURE_NAMES if name not in {"BounceRates", "ExitRates"}]


def evaluate(y_true, probability, threshold):
    predicted = (probability >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, predicted, labels=[0, 1]).ravel()
    return {
        "accuracy": float(accuracy_score(y_true, predicted)),
        "precision": float(precision_score(y_true, predicted, zero_division=0)),
        "recall": float(recall_score(y_true, predicted, zero_division=0)),
        "f1": float(f1_score(y_true, predicted, zero_division=0)),
        "log_loss": float(log_loss(y_true, probability, labels=[0, 1])),
        "brier_score": float(np.mean((probability - y_true) ** 2)),
        "test_sessions": int(len(y_true)),
        "test_purchase_rate": float(np.mean(y_true)),
        "decision_threshold": float(threshold),
        "confusion_matrix": {
            "true_negative": int(tn), "false_positive": int(fp),
            "false_negative": int(fn), "true_positive": int(tp),
        },
    }


def main():
    frame = pd.read_csv(DATA_PATH)
    frame["Month"] = frame["Month"].astype(str).str.strip().map(trainer.MONTH_MAP)
    frame["VisitorType"] = frame["VisitorType"].astype(str).str.strip().map(trainer.VISITOR_TYPE_MAP)
    frame["Weekend"] = frame["Weekend"].astype(int)
    if frame[FEATURE_NAMES + ["Revenue"]].isnull().any().any():
        raise ValueError("Training data contains missing or unmapped feature values.")

    X = frame[FEATURE_NAMES].to_numpy(dtype=np.float64)
    y = frame["Revenue"].astype(int).to_numpy()
    X_train_val, X_test, y_train_val, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )
    X_train, X_validation, y_train, y_validation = train_test_split(
        X_train_val, y_train_val, test_size=0.125, random_state=43, stratify=y_train_val
    )
    edges, X_train_bins = trainer.quantile_bins(X_train)

    candidates = []
    for depth in (3, 4, 5, 6):
        model, rounds, validation_loss = trainer.train_model(
            X_train, y_train, X_validation, y_validation, edges, X_train_bins, depth
        )
        candidates.append((validation_loss, depth, rounds, model))
        print(f"depth={depth}: selected_round={rounds}, validation_log_loss={validation_loss:.4f}", flush=True)

    validation_loss, depth, rounds, model = min(candidates, key=lambda candidate: candidate[0])
    validation_probability = trainer.predict_probability(model, X_validation)
    thresholds = np.linspace(0.02, 0.5, 97)
    threshold = float(thresholds[int(np.argmax([
        f1_score(y_validation, validation_probability >= value, zero_division=0)
        for value in thresholds
    ]))])
    test_probability = trainer.predict_probability(model, X_test)
    candidate_metrics = evaluate(y_test, test_probability, threshold)

    with BASELINE_PATH.open("rb") as artifact_file:
        baseline = pickle.load(artifact_file)
    baseline_X = frame.loc[:, baseline["feature_names"]].to_numpy(dtype=np.float64)
    baseline_X_test = baseline_X[train_test_split(
        np.arange(len(y)), test_size=0.20, random_state=42, stratify=y
    )[1]]
    baseline_probability = trainer.predict_probability(baseline, baseline_X_test)
    baseline_metrics = evaluate(y_test, baseline_probability, float(baseline["decision_threshold"]))

    artifact = {
        "model_type": "xgboost_from_scratch",
        "model_version": f"xgb-no-history-d{depth}-t{rounds}-v1",
        "feature_contract_version": "store-session-no-history-v1",
        "deployed": False,
        "intended_use": "Offline completed-session cold-start benchmark only; not active-session inference.",
        "decision_threshold": threshold,
        "max_depth": depth,
        "n_estimators": len(model["trees"]),
        **model,
        "feature_names": FEATURE_NAMES,
        "target_name": "Revenue",
        "class_names": {0: "No_Revenue", 1: "Revenue"},
        "month_map": trainer.MONTH_MAP,
        "visitor_type_map": trainer.VISITOR_TYPE_MAP,
        "metrics": {
            **candidate_metrics,
            "validation_log_loss": float(validation_loss),
            "validation_sessions": int(len(y_validation)),
        },
        "training_data": "UCI Online Shoppers Purchasing Intention dataset, original class distribution",
        "excluded_features": {
            "BounceRates": "Requires prior completed visit history.",
            "ExitRates": "Requires prior page-view history.",
            "PageValues": "Training feature uses revenue attribution unavailable as an equivalent store input.",
        },
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("wb") as artifact_file:
        pickle.dump(artifact, artifact_file, protocol=pickle.HIGHEST_PROTOCOL)

    report = {
        "evaluation_scope": "Offline held-out UCI benchmark; not store outcomes and not active-session validation.",
        "dataset_rows": int(len(frame)),
        "training_rows": int(len(y_train)),
        "validation_rows": int(len(y_validation)),
        "test_rows": int(len(y_test)),
        "split": {"test_size": 0.20, "validation_fraction_of_train_validation": 0.125,
                  "test_random_state": 42, "validation_random_state": 43, "stratified": True},
        "baseline": {
            "model_version": baseline["model_version"],
            "feature_contract_version": baseline["feature_contract_version"],
            "feature_count": len(baseline["feature_names"]),
            "metrics": baseline_metrics,
        },
        "candidate": {
            "model_version": artifact["model_version"],
            "feature_contract_version": artifact["feature_contract_version"],
            "feature_count": len(FEATURE_NAMES),
            "features": FEATURE_NAMES,
            "metrics": candidate_metrics,
        },
        "limitations": [
            "The benchmark data contains completed sessions; it does not validate live in-session behavior.",
            "No store outcomes are included. Promotion requires consented held-out store sessions.",
            "The candidate artifact is explicitly marked deployed=false and is not accepted by the current backend contract.",
        ],
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Saved candidate: {OUTPUT_PATH}")
    print(f"Saved comparison: {REPORT_PATH}")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
