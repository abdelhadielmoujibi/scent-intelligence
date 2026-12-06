"""Inference adapter for the versioned store-session CART artifact."""

import pickle
from functools import lru_cache
from pathlib import Path

from django.conf import settings


MODEL_TYPE = "decision_tree_cart_from_scratch"
FEATURE_CONTRACT_VERSION = "store-session-v1"


@lru_cache(maxsize=1)
def load_model():
    path = Path(settings.ML_MODEL_PATH)
    with path.open("rb") as artifact_file:
        artifact = pickle.load(artifact_file)

    required = {
        "model_type",
        "model_version",
        "feature_contract_version",
        "feature_names",
        "tree",
        "metrics",
        "decision_threshold",
    }
    if not isinstance(artifact, dict) or not required.issubset(artifact):
        raise ValueError("The configured model artifact does not match the supported decision-tree contract.")
    if artifact["model_type"] != MODEL_TYPE:
        raise ValueError("The configured model artifact is not the supported decision-tree model.")

    from apps.tracking.features import MODEL_FEATURE_ORDER

    if (
        artifact["feature_contract_version"] != FEATURE_CONTRACT_VERSION
        or artifact["feature_names"] != list(MODEL_FEATURE_ORDER)
    ):
        raise ValueError("The model artifact feature contract does not match the active tracking feature contract.")
    return artifact


def model_status():
    try:
        artifact = load_model()
        return {
            "available": True,
            "version": artifact["model_version"],
            "model_type": artifact["model_type"],
            "max_depth": artifact.get("max_depth"),
            "n_estimators": None,
            "criterion": artifact.get("criterion"),
            "feature_names": artifact["feature_names"],
            "training_metrics": artifact.get("metrics", {}),
            "decision_threshold": artifact.get("decision_threshold", 0.5),
            "input_contract_notes": [
                "Store-session-v1 uses only features collected or derived by the storefront.",
                "The decision tree uses the ordered 11-feature contract and does not require feature scaling.",
                "Predictions require page views, durations, and the configured minimum history for bounce/exit rates; the API returns a waiting state until ready.",
            ],
        }
    except (OSError, ValueError, pickle.PickleError) as exc:
        return {
            "available": False,
            "version": None,
            "model_type": None,
            "feature_names": [],
            "training_metrics": {},
            "error": str(exc),
        }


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
            clean_month = value.strip()
            value = month_map.get(clean_month, month_map.get(clean_month[:3]))
        elif name == "VisitorType" and isinstance(value, str):
            value = visitor_map.get(value.strip())
        elif name == "Weekend" and isinstance(value, bool):
            value = int(value)
        try:
            number = float(value)
        except (TypeError, ValueError):
            incompatible.append(name)
            row.append(0.0)
            continue
        if not (-float("inf") < number < float("inf")):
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
        return {
            "ready": False,
            "state": "FEATURE_CONTRACT_MISMATCH",
            "detail": "Some values do not match the model feature contract.",
            "missing_features": [],
            "incompatible_features": incompatible,
        }
    if not session_ended:
        return {
            "ready": False,
            "state": "WAITING_FOR_SESSION_DATA",
            "detail": "End the session and record its page durations before predicting.",
            "missing_features": missing,
            "reasons": {name: (unavailable_features or {}).get(name, "") for name in missing},
        }
    if missing:
        rate_features = {"BounceRates", "ExitRates"}
        state = "WAITING_FOR_HISTORY" if set(missing).issubset(rate_features) else "INCOMPLETE_SESSION_DATA"
        detail = (
            "Waiting for enough completed-session history to calculate stable bounce/exit rates."
            if state == "WAITING_FOR_HISTORY"
            else "Required session telemetry is missing."
        )
        return {
            "ready": False,
            "state": state,
            "detail": detail,
            "missing_features": missing,
            "reasons": {name: (unavailable_features or {}).get(name, "") for name in missing},
        }
    return {
        "ready": row is not None,
        "state": "READY",
        "detail": "All required model inputs are available.",
        "missing_features": [],
        "reasons": {},
    }


def _tree_probability(tree, row):
    node = tree
    while not node["leaf"]:
        node = node["left"] if row[int(node["feature"])] <= float(node["threshold"]) else node["right"]
    return float(node["prob"])


def predict(features):
    artifact = load_model()
    row, missing, incompatible = _input_row(features, artifact)
    if missing:
        raise ValueError("Required model inputs are unavailable: " + ", ".join(missing))
    if incompatible:
        raise ValueError("Model inputs cannot be mapped to the active feature contract: " + ", ".join(incompatible))

    probability = _tree_probability(artifact["tree"], row)
    threshold = float(artifact.get("decision_threshold", 0.5))
    return int(probability >= threshold), probability, artifact["model_version"]
