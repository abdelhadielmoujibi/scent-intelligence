"""Train the model against feature columns that the storefront tracks directly.

Run from the repository root with the ML notebook dependencies installed:
    python model/xgboost/train_tracker_model.py
The original 17-feature artifact is retained; this writes tracker_compatible_model.pkl.
"""
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, log_loss, precision_score, recall_score
from sklearn.model_selection import train_test_split


ROOT = Path(__file__).resolve().parents[2]
DATA_PATH = ROOT / "model" / "online_shoppers_intention.csv"
OUTPUT_PATH = ROOT / "model" / "xgboost" / "tracker_compatible_model.pkl"
FEATURE_NAMES = [
    "Administrative", "Administrative_Duration", "Informational", "Informational_Duration",
    "ProductRelated", "ProductRelated_Duration", "BounceRates", "ExitRates", "Month",
    "VisitorType", "Weekend",
]
MONTH_MAP = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6, "June": 6,
             "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12}
VISITOR_TYPE_MAP = {"Returning_Visitor": 0, "New_Visitor": 1, "Other": 2}


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500.0, 500.0)))


def quantile_bins(X, n_bins=256):
    edges, X_bin = [], np.empty_like(X, dtype=np.int16)
    for feature in range(X.shape[1]):
        column = X[:, feature]
        unique = np.unique(column)
        if len(unique) <= n_bins:
            feature_edges = (unique[:-1] + unique[1:]) / 2.0
        else:
            feature_edges = np.unique(np.percentile(column, np.linspace(0, 100, n_bins + 1)[1:-1]))
        edges.append(feature_edges)
        X_bin[:, feature] = np.searchsorted(feature_edges, column, side="right")
    return edges, X_bin


def best_split(X_bin, gradients, hessians, edges, reg_lambda=1.0, min_child_weight=5.0):
    if X_bin.shape[0] < 4:
        return None, None, 0.0
    total_gradient, total_hessian = gradients.sum(), hessians.sum()
    parent_score = total_gradient**2 / (total_hessian + reg_lambda)
    best_gain, best_feature, best_threshold = 0.0, None, None
    for feature, feature_edges in enumerate(edges):
        bins = len(feature_edges) + 1
        if bins <= 1:
            continue
        codes = X_bin[:, feature]
        gradient_hist = np.bincount(codes, weights=gradients, minlength=bins)
        hessian_hist = np.bincount(codes, weights=hessians, minlength=bins)
        left_gradient, left_hessian = np.cumsum(gradient_hist[:-1]), np.cumsum(hessian_hist[:-1])
        right_gradient, right_hessian = total_gradient - left_gradient, total_hessian - left_hessian
        valid = (left_hessian >= min_child_weight) & (right_hessian >= min_child_weight)
        if not np.any(valid):
            continue
        gains = 0.5 * (
            left_gradient**2 / (left_hessian + reg_lambda)
            + right_gradient**2 / (right_hessian + reg_lambda) - parent_score
        )
        gains = np.where(valid, gains, -1e9)
        index = int(np.argmax(gains))
        if gains[index] > best_gain:
            best_gain, best_feature, best_threshold = float(gains[index]), feature, float(feature_edges[index])
    return best_feature, best_threshold, best_gain


def build_tree(X, X_bin, gradients, hessians, edges, depth, max_depth, reg_lambda=1.0,
               gamma=0.1, min_child_weight=5.0):
    weight = -float(gradients.sum()) / (float(hessians.sum()) + reg_lambda)
    if depth >= max_depth or len(gradients) < 4:
        return {"leaf": True, "weight": weight}
    feature, threshold, gain = best_split(X_bin, gradients, hessians, edges, reg_lambda, min_child_weight)
    if feature is None or gain - gamma <= 1e-7:
        return {"leaf": True, "weight": weight}
    left_mask = X[:, feature] <= threshold
    return {
        "leaf": False, "feature": int(feature), "threshold": threshold, "gain": gain,
        "left": build_tree(X[left_mask], X_bin[left_mask], gradients[left_mask], hessians[left_mask], edges,
                            depth + 1, max_depth, reg_lambda, gamma, min_child_weight),
        "right": build_tree(X[~left_mask], X_bin[~left_mask], gradients[~left_mask], hessians[~left_mask], edges,
                             depth + 1, max_depth, reg_lambda, gamma, min_child_weight),
    }


def tree_values(tree, X):
    result = np.empty(len(X), dtype=np.float64)

    def walk(node, indices):
        if not len(indices):
            return
        if node["leaf"]:
            result[indices] = node["weight"]
            return
        left = X[indices, node["feature"]] <= node["threshold"]
        walk(node["left"], indices[left])
        walk(node["right"], indices[~left])

    walk(tree, np.arange(len(X)))
    return result


def train_model(X_train, y_train, X_validation, y_validation, edges, X_train_bins, depth, rounds=120):
    base = float(np.mean(y_train))
    base_score = float(np.log(base / (1.0 - base)))
    train_margin = np.full(len(X_train), base_score)
    validation_margin = np.full(len(X_validation), base_score)
    trees, validation_losses = [], []
    learning_rate = 0.1
    for _ in range(rounds):
        probability = sigmoid(train_margin)
        gradients = probability - y_train
        hessians = np.maximum(probability * (1.0 - probability), 1e-6)
        tree = build_tree(X_train, X_train_bins, gradients, hessians, edges, 0, depth)
        trees.append(tree)
        train_margin += learning_rate * tree_values(tree, X_train)
        validation_margin += learning_rate * tree_values(tree, X_validation)
        validation_losses.append(log_loss(y_validation, sigmoid(validation_margin)))
    best_round = int(np.argmin(validation_losses)) + 1
    return {"base_score": base_score, "learning_rate": learning_rate, "trees": trees[:best_round]}, best_round, min(validation_losses)


def predict_probability(model, X):
    margin = np.full(len(X), model["base_score"])
    for tree in model["trees"]:
        margin += model["learning_rate"] * tree_values(tree, X)
    return sigmoid(margin)


def main():
    np.random.seed(42)
    frame = pd.read_csv(DATA_PATH)
    frame["Month"] = frame["Month"].astype(str).str.strip().map(MONTH_MAP)
    frame["VisitorType"] = frame["VisitorType"].astype(str).str.strip().map(VISITOR_TYPE_MAP)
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
    edges, X_train_bins = quantile_bins(X_train)
    candidates = []
    for depth in (3, 4, 5, 6):
        model, rounds, validation_loss = train_model(
            X_train, y_train, X_validation, y_validation, edges, X_train_bins, depth
        )
        candidates.append((validation_loss, depth, rounds, model))
        print(f"depth={depth}: selected_round={rounds}, validation_log_loss={validation_loss:.4f}", flush=True)
    _, depth, rounds, model = min(candidates, key=lambda candidate: candidate[0])

    validation_probability = predict_probability(model, X_validation)
    thresholds = np.linspace(0.02, 0.5, 97)
    threshold_scores = [
        f1_score(y_validation, validation_probability >= threshold, zero_division=0)
        for threshold in thresholds
    ]
    decision_threshold = float(thresholds[int(np.argmax(threshold_scores))])

    test_probability = predict_probability(model, X_test)
    test_prediction = (test_probability >= decision_threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, test_prediction, labels=[0, 1]).ravel()
    metrics = {
        "accuracy": float(accuracy_score(y_test, test_prediction)),
        "precision": float(precision_score(y_test, test_prediction, zero_division=0)),
        "recall": float(recall_score(y_test, test_prediction, zero_division=0)),
        "f1": float(f1_score(y_test, test_prediction, zero_division=0)),
        "log_loss": float(log_loss(y_test, test_probability)),
        "specificity": float(tn / (tn + fp)) if tn + fp else 0.0,
        "test_sessions": int(len(y_test)),
        "test_purchase_rate": float(np.mean(y_test)),
        "threshold": decision_threshold,
        "validation_log_loss": float(min(candidates, key=lambda candidate: candidate[0])[0]),
        "confusion_matrix": {"true_negative": int(tn), "false_positive": int(fp),
                             "false_negative": int(fn), "true_positive": int(tp)},
    }
    artifact = {
        "model_type": "xgboost_from_scratch",
        "model_version": f"xgb-tracker-d{depth}-t{rounds}-v1",
        "feature_contract_version": "store-session-v1",
        "decision_threshold": decision_threshold,
        "max_depth": depth,
        "n_estimators": len(model["trees"]),
        **model,
        "feature_names": FEATURE_NAMES,
        "target_name": "Revenue",
        "class_names": {0: "No_Revenue", 1: "Revenue"},
        "month_map": MONTH_MAP,
        "visitor_type_map": VISITOR_TYPE_MAP,
        "metrics": metrics,
        "training_data": "UCI Online Shoppers Purchasing Intention dataset, original class distribution",
        "excluded_features": {
            "PageValues": "Training feature is revenue attribution; store proxy is not equivalent.",
            "SpecialDay": "Dataset dates are not aligned to the store's local market calendar.",
            "OperatingSystems": "Store labels do not identify the dataset's numeric source codes.",
            "Browser": "Store labels do not identify the dataset's numeric source codes.",
            "Region": "Store captures ISO country codes, not the dataset's regional codes.",
            "TrafficType": "Store source labels do not identify the dataset's numeric campaign codes.",
        },
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("wb") as artifact_file:
        pickle.dump(artifact, artifact_file, protocol=pickle.HIGHEST_PROTOCOL)
    print(f"Saved {OUTPUT_PATH}")
    print(f"Version: {artifact['model_version']}")
    print(f"Test metrics: {metrics}")


if __name__ == "__main__":
    main()
