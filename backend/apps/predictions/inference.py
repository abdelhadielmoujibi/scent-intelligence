"""Inference adapter for the versioned store-session CART artifact."""

import pickle
from functools import lru_cache
from pathlib import Path

from django.conf import settings


MODEL_TYPE = "decision_tree_cart_from_scratch"
FEATURE_CONTRACT_VERSION = "store-session-v2"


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
                "Store-session-v2 uses only features collected by the storefront for the current visit.",
                "The decision tree uses the ordered 9-feature contract and does not require feature scaling.",
                "BounceRates and ExitRates are excluded: they depend on pages per visit, which differs strongly between the UCI site and this store.",
                "Active-session estimates use partial telemetry; the model was evaluated on completed UCI sessions, so active-session performance is not yet validated.",
                "Predictions require page views and durations; no store history is needed.",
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


def prediction_readiness(features, unavailable_features=None, session_ended=False, outcome_recorded=False):
    if outcome_recorded:
        return {
            "ready": False,
            "state": "OUTCOME_ALREADY_RECORDED",
            "detail": "This session's purchase outcome is already recorded, so it cannot be forecast.",
            "missing_features": [],
        }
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
    if missing:
        rate_features = {"BounceRates", "ExitRates"}
        if set(missing).issubset(rate_features):
            state = "WAITING_FOR_HISTORY"
            detail = "Waiting for enough completed-session history to calculate stable bounce/exit rates."
        elif session_ended:
            state = "INCOMPLETE_SESSION_DATA"
            detail = "This session ended without all required page-view and duration telemetry."
        else:
            state = "WAITING_FOR_SESSION_DATA"
            detail = "Keep the session active while page views and durations are collected."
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
        "detail": (
            "Required inputs are available for an estimate from current session activity."
            if not session_ended
            else "All required model inputs are available."
        ),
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
