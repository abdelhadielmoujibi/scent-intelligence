# Model guide

This folder contains the training notebooks, datasets, and serialized model artifacts used by Scent Intelligence. The classification notebooks predict the `Revenue` label from online-shopping sessions. The source data is the UCI Online Shoppers Purchasing Intention dataset, so the benchmark results describe general e-commerce behavior rather than perfume-store performance.

## Models at a glance

| Model | Implementation | Main idea | Regularization or tuning | Saved artifact | Best use |
| --- | --- | --- | --- | --- | --- |
| Decision Tree | NumPy, from scratch | CART splits using Gini or entropy | `max_depth`, `min_samples_leaf`, criterion | [`decision_tree/model.pkl`](decision_tree/model.pkl) | Interpretable baseline |
| KNN | NumPy, from scratch | Majority vote from nearest Euclidean neighbors | `K`, z-score normalization | [`knn/model.pkl`](knn/model.pkl) | Simple local-neighborhood baseline |
| Logistic Regression | NumPy, from scratch | Sigmoid probability model with gradient descent | Learning rate, polynomial degree, L1, and L2 | [`logistic_regression/model.pkl`](logistic_regression/model.pkl) | Fast, explainable linear baseline |
| Linear SVC | scikit-learn benchmark plus NumPy teaching implementation | Maximum-margin classifier with hinge loss | `C`; scratch comparison includes L1 and L2 | [`svc/model.pkl`](svc/model.pkl) | Margin-based comparison |

KNN is intentionally left without L1/L2 coefficient regularization because it has no learned coefficient vector. Its meaningful controls are the distance metric, feature scaling, and neighbor count `K`.

The XGBoost directory and artifacts were removed from this checkout. They are not included in the comparison below.

The standalone polynomial-regression notebook is also not present in this checkout. Polynomial degree-2 features remain part of the logistic-regression notebook.

## Feature scaling and preprocessing

| Model | Scaling or normalization | Details |
| --- | --- | --- |
| Decision Tree | None | Uses numeric values after categorical conversion. Tree split order does not require z-score scaling. |
| KNN | Manual z-score | Computes training mean and standard deviation, applies `(X - mean) / std` to train and test data, and stores the parameters in the artifact. The notebook also plots raw versus normalized KNN results. |
| Logistic Regression | Manual z-score | Normalizes the original features using training statistics. Degree-2 polynomial features are normalized again before training. |
| Linear SVC | `StandardScaler` plus one-hot encoding | Numeric features are standardized inside the preprocessing pipeline. `Month` and `VisitorType` are one-hot encoded and are not z-score scaled. The scratch toy margin experiments also use `StandardScaler`. |

All learned scaling parameters are fitted on training data and reused for test data. This keeps test information out of preprocessing.

## Classification notebooks

### Decision tree

Notebook: [`decision_tree/decision_tree.ipynb`](decision_tree/decision_tree.ipynb)

The tree is implemented from scratch with vectorized NumPy split search. It supports Gini impurity and entropy, then selects a depth using the notebook's train/test split. It uses converted numeric values without standardization; monotonic feature scaling would not change the split order. The notebook artifact is `cart-entropy-d8-v1`.

The backend uses [`decision_tree/tracker_compatible_model.pkl`](decision_tree/tracker_compatible_model.pkl), trained by [`decision_tree/train_tracker_model.py`](decision_tree/train_tracker_model.py). This artifact uses the exact 9-feature `store-session-v2` contract (no `BounceRates` or `ExitRates`) and evaluates on the original untouched holdout. Those two rates were removed because their values depend on pages per visit, which is far lower in the store than on the UCI site; see `docs/model-contract-review.md`.

Saved artifact metrics:

| Accuracy | Precision | Recall | F1 |
| ---: | ---: | ---: | ---: |
| 90.14% | 91.00% | 89.09% | 90.03% |

Backend artifact metrics on the untouched holdout:

| Artifact | Accuracy | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: |
| v2, 9 inputs (active) | 69.55% | 26.44% | 54.19% | 35.54% |
| v1, 11 inputs (previous) | 65.33% | 25.94% | 66.75% | 37.36% |

The tree is easy to inspect and explain. Deep trees can overfit, so `max_depth` and `min_samples_leaf` should be selected with validation data.

### KNN

Notebook: [`knn/knn.ipynb`](knn/knn.ipynb)

This is a pure-NumPy Euclidean KNN classifier. It converts categorical fields to numeric values, standardizes the features, tests `K` values from 1 through 31, and saves the selected `K=5` model together with the normalized training matrix.

Saved artifact metrics:

| Accuracy | Precision | Recall | F1 |
| ---: | ---: | ---: | ---: |
| 84.53% | 81.03% | 90.17% | 85.36% |

KNN is straightforward and has strong recall in this split, but prediction requires storing and scanning the training data. Its results are sensitive to scaling, feature encoding, and the choice of `K`.

### Logistic regression

Notebook: [`logistic_regression/logistic_regression.ipynb`](logistic_regression/logistic_regression.ipynb)

The model is coded with NumPy: sigmoid, binary cross-entropy, gradients, gradient descent, prediction, and a degree-2 polynomial expansion. It applies manual z-score normalization before training and normalizes the expanded polynomial features again. The notebook now includes from-scratch L1 and L2 penalties on the weight matrix; the intercept remains unpenalized. L1 uses the `sign(W)` subgradient and L2 uses `W` in the gradient.

The saved artifact is the polynomial degree-2 version, `logistic-poly2-v1`.

Saved artifact metrics:

| Accuracy | Precision | Recall | F1 | Log loss |
| ---: | ---: | ---: | ---: | ---: |
| 86.06% | 86.92% | 84.89% | 85.90% | 0.372 |

Logistic regression is fast, compact, and easy to explain. It is a good baseline and a useful model when calibrated probabilities and coefficient inspection matter. Polynomial features increase flexibility while also increasing overfitting risk.

### Linear SVC

Notebook: [`svc/svc.ipynb`](svc/svc.ipynb)

The notebook contains a from-scratch NumPy hard-margin and soft-margin demonstration with L1 and L2 penalties, plus a scikit-learn linear SVC benchmark. The scratch section leaves the bias unpenalized. Numeric project features use `StandardScaler` and categorical features use one-hot encoding inside the preprocessing pipeline; `C` is selected by cross-validation.

The SVC artifact was evaluated on the original untouched holdout recreated from the source dataset. Its saved metrics are:

| Accuracy | Precision | Recall | F1 | ROC AUC |
| ---: | ---: | ---: | ---: | ---: |
| 62.57% | 23.51% | 62.83% | 34.21% | 0.686 |

The model favors recall at the default decision threshold, but its precision and F1 are weak on this holdout. SVC produces decision scores rather than calibrated purchase probabilities unless an additional calibration step is added.

## How to read the comparison

The scores in the table below come from different evaluation scopes:

| Scope | Models | Meaning |
| --- | --- | --- |
| Balanced-file split | Decision tree, KNN, and logistic regression | Useful for comparing implementations inside those notebooks. The class balance makes accuracy and F1 easier to read, but these figures are optimistic for the naturally imbalanced task. |
| Original untouched holdout | Linear SVC | Better evidence for deployment-style behavior because the holdout keeps the original purchase rate. |

Summary of the saved artifacts:

| Model artifact | Evaluation scope | Accuracy | Precision | Recall | F1 | Deployment status |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Decision tree `cart-entropy-d8-v1` | Balanced-file split | 90.14% | 91.00% | 89.09% | 90.03% | Notebook baseline |
| Tracker tree `cart-store-session-v2-entropy-d8` | Original untouched holdout | 69.55% | 26.44% | 54.19% | 35.54% | Active backend artifact |
| Tracker tree `cart-store-session-entropy-d8-v1` | Original untouched holdout | 65.33% | 25.94% | 66.75% | 37.36% | Previous (11 inputs) |
| KNN `knn-balanced-v1` | Balanced-file split | 84.53% | 81.03% | 90.17% | 85.36% | Baseline |
| Logistic `logistic-poly2-v1` | Balanced-file split | 86.06% | 86.92% | 84.89% | 85.90% | Baseline |
| Linear SVC `svc-linear-balanced-c1-v1` | Original untouched holdout | 62.57% | 23.51% | 62.83% | 34.21% | Benchmark |

## Recommendation

The decision tree is the active backend model because its tracker-compatible artifact matches the store-session feature contract and its inference path is implemented in Django. Its untouched-holdout F1 is modest, so treat it as a baseline while consented Scent Intelligence outcomes accumulate.

Keep logistic regression as the compact probability baseline and use its L1/L2 variants when coefficient shrinkage or sparsity is useful. KNN remains a teaching and benchmark model because inference scales with the stored training set. The current linear SVC is a margin baseline, but its holdout F1 is substantially lower than the decision tree's balanced-split F1 and it does not provide calibrated probabilities by default.

The backend configuration points to `model/decision_tree/tracker_compatible_model.pkl`. The artifact is mounted read-only in Docker and loaded by `backend/apps/predictions/inference.py`.

Before using any model to influence customer-facing behavior, retrain or calibrate it with consented Scent Intelligence outcomes. The UCI benchmark is a starting point; it is not evidence of performance on perfume shoppers. Compare future candidates on the same feature contract, the same untouched holdout policy, F1, recall, precision, calibration, coverage, and business outcomes.

## Running the notebooks

Run notebooks from the repository root or from their model subdirectory. The notebooks resolve the CSV files from the `model` folder and save their artifacts beside the corresponding notebook. Rebuild the backend artifact with `python model/decision_tree/train_tracker_model.py` after changing the feature contract or tree settings.

The model code is educational and mostly implemented from scratch. The saved SVC benchmark uses scikit-learn by design, while its L1/L2 teaching implementation is written with NumPy.
