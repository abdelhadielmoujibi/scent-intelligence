# SVM margin comparison

Notebook: [`svc.ipynb`](svc.ipynb)

This notebook now compares four from-scratch linear SVM formulations:

| Margin | Penalty | Objective or constraint | Practical meaning |
| --- | --- | --- | --- |
| Hard margin | L1 | Minimize `lambda * ||w||_1` subject to `y_i (w.x_i + b) >= 1` | Sparse separator when the classes are separable |
| Hard margin | L2 | Minimize `lambda / 2 * ||w||_2^2` subject to `y_i (w.x_i + b) >= 1` | Smooth maximum-margin separator when the classes are separable |
| Soft margin | L1 | `lambda * ||w||_1 + C * mean(hinge_loss)` | Sparse weights while allowing classification violations |
| Soft margin | L2 | `lambda / 2 * ||w||_2^2 + C * mean(hinge_loss)` | Smooth shrinkage while allowing classification violations |

The bias `b` is excluded from both regularization penalties.

## From-scratch implementation

`fit_margin_svm` is written with NumPy in the educational section of the notebook.

- Hard margin uses projected subgradient updates. Each violated point is projected onto the half-space `y_i (w.x_i + b) >= 1`.
- Soft margin uses the hinge-loss subgradient. Violations contribute to the weight and bias updates.
- L1 uses `sign(w)` as its subgradient and can push weights exactly or nearly to zero.
- L2 uses `w` as its gradient and shrinks correlated weights smoothly.

The hard-margin experiment uses a deliberately separable synthetic dataset. This is necessary because a hard-margin solution does not exist when classes overlap. The soft-margin experiment is the appropriate formulation for the online-shopper data, which contains noise and overlapping classes.

The comparison cell reports, for each of the four variants:

- test accuracy;
- minimum test margin;
- the number of test points inside or beyond the margin;
- the number of nonzero weights;
- optimization iterations;
- objective and margin-violation curves.

The notebook also compares the two from-scratch soft-margin models with the scikit-learn linear SVC on the same untouched UCI holdout. The scikit-learn benchmark uses the usual L2 soft-margin formulation and a cross-validated `C`.

## Existing SVC artifact

The saved [`model.pkl`](model.pkl) is the earlier linear SVC benchmark. Its recorded untouched-holdout metrics are:

| Accuracy | Precision | Recall | F1 | ROC AUC |
| ---: | ---: | ---: | ---: | ---: |
| 62.57% | 23.51% | 62.83% | 34.21% | 0.686 |

These metrics belong to the saved scikit-learn pipeline. Re-run the notebook after changing the training code if a new artifact is required.

## Recommendation

Use soft-margin L2 as the default SVM formulation for the project data. It handles overlapping classes, gives stable updates, and is the formulation used by the existing linear SVC benchmark.

Use soft-margin L1 when a sparse feature set is useful and you want weak or irrelevant coefficients to shrink toward zero. Use hard margin only as a teaching or controlled experiment on data that is demonstrably separable. For a deployed SVM, select `C` and `lambda_reg` using validation data, evaluate on an untouched holdout, and calibrate decision scores before treating them as purchase probabilities.

The backend currently uses the tracker-compatible decision-tree artifact at `model/decision_tree/tracker_compatible_model.pkl`. Promoting SVC would require an explicit backend adapter, feature contract, and evaluation against the same untouched holdout.
