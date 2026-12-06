"""Train the decision-tree artifact used by the store-session backend contract.

The training implementation is deliberately self-contained and mirrors the
from-scratch CART code in decision_tree.ipynb. It trains on the balanced UCI
training file, while metrics are reported on the untouched original holdout.

store-session-v2 drops BounceRates and ExitRates. Those rates depend on how
many pages a visit has: the UCI site averages ~30 product pages per visit,
this store far fewer, so store values fall outside the trained range (store
ExitRates ~0.09 vs UCI 0.02-0.03, while v1's first split was ExitRates <= 0.040).
Without them the model also needs no completed-session history (no cold start).
"""

import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split


ROOT = Path(__file__).resolve().parents[2]
BALANCED_DATA_PATH = ROOT / "model" / "online_shoppers_balanced_train.csv"
SOURCE_DATA_PATH = ROOT / "model" / "online_shoppers_intention.csv"
OUTPUT_PATH = ROOT / "model" / "decision_tree" / "tracker_compatible_model.pkl"

MODEL_FEATURE_ORDER = [
    "Administrative",
    "Administrative_Duration",
    "Informational",
    "Informational_Duration",
    "ProductRelated",
    "ProductRelated_Duration",
    "Month",
    "VisitorType",
    "Weekend",
]

MONTH_MAP = {
    "Jan": 1,
    "Feb": 2,
    "Mar": 3,
    "Apr": 4,
    "May": 5,
    "June": 6,
    "Jul": 7,
    "Aug": 8,
    "Sep": 9,
    "Oct": 10,
    "Nov": 11,
    "Dec": 12,
}
VISITOR_TYPE_MAP = {
    "Returning_Visitor": 0,
    "New_Visitor": 1,
    "Other": 2,
}


def prepare_frame(frame: pd.DataFrame, include_target: bool = False) -> pd.DataFrame:
    result = frame.copy()
    result["Month"] = result["Month"].astype(str).str.strip().map(MONTH_MAP)
    result["VisitorType"] = result["VisitorType"].astype(str).str.strip().map(VISITOR_TYPE_MAP)
    result["Weekend"] = result["Weekend"].astype(int)
    columns = MODEL_FEATURE_ORDER + (["Revenue"] if include_target else [])
    result = result[columns]
    if result.isnull().any().any():
        raise ValueError("The selected model features contain unmapped or missing values.")
    return result.astype(np.float64)


def impurity_score(y_values: np.ndarray, criterion: str) -> float:
    if len(y_values) == 0:
        return 0.0
    p1 = float(np.mean(y_values))
    p0 = 1.0 - p1
    if criterion == "entropy":
        score = 0.0
        if p1 > 0:
            score -= p1 * np.log2(p1)
        if p0 > 0:
            score -= p0 * np.log2(p0)
        return float(score)
    return float(2.0 * p1 * p0)


def best_split(X_node, y_node, criterion="entropy", min_samples_leaf=5):
    n_samples, n_features = X_node.shape
    if n_samples < 2 * min_samples_leaf:
        return None, None, 0.0

    parent_impurity = impurity_score(y_node, criterion)
    if parent_impurity <= 1e-12:
        return None, None, 0.0

    best_gain = 0.0
    best_feature = None
    best_threshold = None
    total_positives = float(y_node.sum())

    for feature_index in range(n_features):
        order = np.argsort(X_node[:, feature_index])
        values = X_node[order, feature_index]
        labels = y_node[order]
        valid_thresholds = values[:-1] != values[1:]
        if not np.any(valid_thresholds):
            continue

        left_count = np.arange(1, n_samples, dtype=np.float64)
        right_count = n_samples - left_count
        left_positive = np.cumsum(labels[:-1], dtype=np.float64)
        right_positive = total_positives - left_positive
        left_probability = left_positive / left_count
        right_probability = right_positive / right_count

        if criterion == "entropy":
            left_entropy = np.zeros_like(left_probability)
            right_entropy = np.zeros_like(right_probability)
            for probabilities, target in (
                (left_probability, left_entropy),
                (right_probability, right_entropy),
            ):
                complement = 1.0 - probabilities
                safe_probability = np.clip(probabilities, 1e-12, 1.0)
                safe_complement = np.clip(complement, 1e-12, 1.0)
                target -= np.where(probabilities > 0, probabilities * np.log2(safe_probability), 0.0)
                target -= np.where(complement > 0, complement * np.log2(safe_complement), 0.0)
            weighted_impurity = (left_count * left_entropy + right_count * right_entropy) / n_samples
        else:
            left_impurity = 2.0 * left_probability * (1.0 - left_probability)
            right_impurity = 2.0 * right_probability * (1.0 - right_probability)
            weighted_impurity = (left_count * left_impurity + right_count * right_impurity) / n_samples

        gains = parent_impurity - weighted_impurity
        valid_sizes = (left_count >= min_samples_leaf) & (right_count >= min_samples_leaf) & valid_thresholds
        gains = np.where(valid_sizes, gains, -1.0)
        split_index = int(np.argmax(gains))
        if gains[split_index] > best_gain:
            best_gain = float(gains[split_index])
            best_feature = int(feature_index)
            best_threshold = float((values[split_index] + values[split_index + 1]) / 2.0)

    return best_feature, best_threshold, best_gain


def build_tree(X_node, y_node, depth=0, max_depth=8, min_samples_leaf=5, criterion="entropy"):
    sample_count = len(y_node)
    positive_probability = float(np.mean(y_node))
    if (
        depth >= max_depth
        or sample_count < 2 * min_samples_leaf
        or positive_probability in (0.0, 1.0)
    ):
        return {
            "leaf": True,
            "prob": positive_probability,
            "pred": int(positive_probability >= 0.5),
            "n": int(sample_count),
        }

    feature, threshold, gain = best_split(
        X_node, y_node, criterion=criterion, min_samples_leaf=min_samples_leaf
    )
    if feature is None or gain <= 1e-7:
        return {
            "leaf": True,
            "prob": positive_probability,
            "pred": int(positive_probability >= 0.5),
            "n": int(sample_count),
        }

    left_mask = X_node[:, feature] <= threshold
    return {
        "leaf": False,
        "feature": feature,
        "threshold": threshold,
        "gain": gain,
        "n": int(sample_count),
        "left": build_tree(
            X_node[left_mask], y_node[left_mask], depth + 1,
            max_depth, min_samples_leaf, criterion,
        ),
        "right": build_tree(
            X_node[~left_mask], y_node[~left_mask], depth + 1,
            max_depth, min_samples_leaf, criterion,
        ),
    }


def predict_tree_probability(tree, X_values):
    probabilities = np.empty(len(X_values), dtype=np.float64)
    for row_index, row in enumerate(X_values):
        node = tree
        while not node["leaf"]:
            node = node["left"] if row[node["feature"]] <= node["threshold"] else node["right"]
        probabilities[row_index] = node["prob"]
    return probabilities


def main():
    balanced = pd.read_csv(BALANCED_DATA_PATH)
    source = pd.read_csv(SOURCE_DATA_PATH)

    balanced_prepared = prepare_frame(balanced, include_target=True)
    source_prepared = prepare_frame(source, include_target=True)
    X_train = balanced_prepared[MODEL_FEATURE_ORDER].to_numpy(dtype=np.float64)
    y_train = balanced_prepared["Revenue"].to_numpy(dtype=np.int64)

    source_X = source_prepared[MODEL_FEATURE_ORDER]
    source_y = source_prepared["Revenue"].astype(int)
    _, X_test, _, y_test = train_test_split(
        source_X, source_y, test_size=0.20, stratify=source_y, random_state=42
    )
    X_test = X_test.to_numpy(dtype=np.float64)
    y_test = y_test.to_numpy(dtype=np.int64)

    criterion = "entropy"
    max_depth = 8
    min_samples_leaf = 5
    tree = build_tree(
        X_train, y_train,
        max_depth=max_depth,
        min_samples_leaf=min_samples_leaf,
        criterion=criterion,
    )
    probabilities = predict_tree_probability(tree, X_test)
    predictions = (probabilities >= 0.5).astype(np.int64)
    tn = int(np.sum((y_test == 0) & (predictions == 0)))
    fp = int(np.sum((y_test == 0) & (predictions == 1)))
    fn = int(np.sum((y_test == 1) & (predictions == 0)))
    tp = int(np.sum((y_test == 1) & (predictions == 1)))

    metrics = {
        "accuracy": float(accuracy_score(y_test, predictions)),
        "precision": float(precision_score(y_test, predictions, zero_division=0)),
        "recall": float(recall_score(y_test, predictions, zero_division=0)),
        "f1": float(f1_score(y_test, predictions, zero_division=0)),
        "error_rate": float(1.0 - accuracy_score(y_test, predictions)),
        "test_sessions": int(len(y_test)),
        "test_purchase_rate": float(np.mean(y_test)),
        "decision_threshold": 0.5,
        "confusion_matrix": {
            "true_negative": tn,
            "false_positive": fp,
            "false_negative": fn,
            "true_positive": tp,
        },
    }

    artifact = {
        "model_type": "decision_tree_cart_from_scratch",
        "model_version": "cart-store-session-v2-entropy-d8",
        "feature_contract_version": "store-session-v2",
        "criterion": criterion,
        "max_depth": max_depth,
        "min_samples_leaf": min_samples_leaf,
        "decision_threshold": 0.5,
        "feature_names": list(MODEL_FEATURE_ORDER),
        "target_name": "Revenue",
        "class_names": {0: "No_Revenue", 1: "Revenue"},
        "month_map": MONTH_MAP,
        "visitor_type_map": VISITOR_TYPE_MAP,
        "tree": tree,
        "metrics": metrics,
        "training_data": str(BALANCED_DATA_PATH),
        "evaluation_data": str(SOURCE_DATA_PATH),
        "training_rows": int(len(y_train)),
        "excluded_features": [
            "BounceRates", "ExitRates", "PageValues", "SpecialDay",
            "OperatingSystems", "Browser", "Region", "TrafficType",
        ],
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("wb") as artifact_file:
        pickle.dump(artifact, artifact_file, protocol=pickle.HIGHEST_PROTOCOL)

    print(f"Saved {OUTPUT_PATH}")
    print(metrics)


if __name__ == "__main__":
    main()
