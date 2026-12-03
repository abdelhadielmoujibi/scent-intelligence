"""Inference adapter for the versioned XGBoost artifact in /ml-model."""
import math
import pickle
from functools import lru_cache
from pathlib import Path

from django.conf import settings


@lru_cache(maxsize=1)
def load_model():
    path = Path(settings.ML_MODEL_PATH)
    with path.open("rb") as artifact_file:
        artifact = pickle.load(artifact_file)
    required = {"model_type", "model_version", "feature_contract_version", "feature_names", "trees",
                "metrics", "base_score", "learning_rate", "decision_threshold"}
    if not isinstance(artifact, dict) or not required.issubset(artifact):
        raise ValueError("The configured model artifact does not match the supported XGBoost contract.")
    if artifact["model_type"] != "xgboost_from_scratch":
        raise ValueError("The configured model artifact is not the supported XGBoost model.")
    from apps.tracking.features import MODEL_FEATURE_ORDER
    if artifact["feature_contract_version"] != "store-session-v1" or artifact["feature_names"] != list(MODEL_FEATURE_ORDER):
        raise ValueError("The model artifact feature contract does not match the active tracking feature contract.")
    return artifact


def model_status():
    try:
        artifact = load_model()
        return {"available": True, "version": artifact["model_version"], "model_type": artifact["model_type"],
                "max_depth": artifact.get("max_depth"), "n_estimators": artifact.get("n_estimators"),
                "feature_names": artifact["feature_names"], "training_metrics": artifact.get("metrics", {}),
                "decision_threshold": artifact.get("decision_threshold", 0.5),
                "input_contract_notes": [
                    "Store-session-v1 uses only features collected or derived by the storefront; original UCI category codes are excluded.",
                    "The UCI PageValues feature uses revenue attribution and is excluded because the storefront's diagnostic proxy differs.",
                    "Predictions require page views, durations, and the configured minimum history for bounce/exit rates; the API returns a waiting state until ready.",
                ]}
    except (OSError, ValueError, pickle.PickleError) as exc:
        return {"available": False, "version": None, "model_type": None, "feature_names": [],
                "training_metrics": {}, "error": str(exc)}


def _tree_value(tree, row):
    node = tree
    while not node["leaf"]:
        index = int(node["feature"])
        node = node["left"] if row[index] <= float(node.get("threshold", node.get("thresh"))) else node["right"]
    return float(node["weight"])


def _input_row(features, artifact):
    names = artifact["feature_names"]
    missing = [name for name in names if features.get(name) is None]
    if missing:
        return None, missing, []

    month_map = artifact.get("month_map", {})
    visitor_map = artifact.get("visitor_type_map", {})
    row = []
    incompatible = []
    for name in names:
        value = features[name]
        if name == "Month" and isinstance(value, str):
            value = month_map.get(value.strip()[:3], month_map.get(value.strip()))
        elif name == "VisitorType" and isinstance(value, str):
            value = visitor_map.get(value.strip())
        elif name == "Weekend" and isinstance(value, bool):
            value = int(value)
        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            incompatible.append(name)
            row.append(0.0)
            continue
        if not math.isfinite(number):
            incompatible.append(name)
            row.append(0.0)
            continue
        row.append(number)
    return (None if incompatible else row), [], incompatible


def prediction_readiness(features, unavailable_features=None, session_ended=False):
    try:
        artifact = load_model()
    except (OSError, ValueError, pickle.PickleError) as exc:
        return {"ready": False, "state": "MODEL_UNAVAILABLE", "detail": str(exc), "missing_features": []}
    row, missing, incompatible = _input_row(features, artifact)
    if incompatible:
        return {"ready": False, "state": "FEATURE_CONTRACT_MISMATCH",
                "detail": "Some values do not match the model feature contract.",
                "missing_features": [], "incompatible_features": incompatible}
    if not session_ended:
        return {"ready": False, "state": "WAITING_FOR_SESSION_DATA",
                "detail": "End the session and record its page durations before predicting.",
                "missing_features": missing, "reasons": {name: (unavailable_features or {}).get(name, "") for name in missing}}
    if missing:
        rate_features = {"BounceRates", "ExitRates"}
        state = "WAITING_FOR_HISTORY" if set(missing).issubset(rate_features) else "INCOMPLETE_SESSION_DATA"
        detail = "Waiting for enough completed-session history to calculate stable bounce/exit rates." if state == "WAITING_FOR_HISTORY" else "Required session telemetry is missing."
        return {"ready": False, "state": state, "detail": detail,
                "missing_features": missing, "reasons": {name: (unavailable_features or {}).get(name, "") for name in missing}}
    return {"ready": row is not None, "state": "READY", "detail": "All required model inputs are available.",
            "missing_features": [], "reasons": {}}


def predict(features):
    artifact = load_model()
    row, missing, incompatible = _input_row(features, artifact)
    if missing:
        raise ValueError("Required model inputs are unavailable: " + ", ".join(missing))
    if incompatible:
        raise ValueError("Model inputs cannot be mapped to the active feature contract: " + ", ".join(incompatible))

    margin = float(artifact["base_score"]) + float(artifact["learning_rate"]) * sum(
        _tree_value(tree, row) for tree in artifact["trees"]
    )
    probability = 1.0 / (1.0 + math.exp(-max(-500.0, min(500.0, margin))))
    return int(probability >= float(artifact.get("decision_threshold", 0.5))), probability, artifact["model_version"]
