# Model contract review: store-session decision tree

## Scope

The active backend artifact is a from-scratch CART decision tree trained on the balanced UCI training file with the exact `store-session-v2` feature order. Metrics below come from the original, naturally imbalanced 20% holdout of 2,466 sessions.

These are completed-session UCI results, not store outcomes. They do not measure active-session behavior or Scent Intelligence perfume shoppers.

## Held-out metrics

| Metric | Active tree (v2, 9 inputs) | Previous tree (v1, 11 inputs) |
| --- | ---: | ---: |
| Version | `cart-store-session-v2-entropy-d8` | `cart-store-session-entropy-d8-v1` |
| Decision threshold | 0.500 | 0.500 |
| Accuracy | 69.55% | 65.33% |
| Precision | 26.44% | 25.94% |
| Recall | 54.19% | 66.75% |
| F1 | 35.54% | 37.36% |
| Specificity | 72.36% | 65.07% |
| False positives | 576 | 728 |
| False negatives | 175 | 127 |
| Leaves | 132 | 153 |

The held-out purchase rate is 15.49%. Accuracy alone is not sufficient because the no-purchase class is the majority class; monitor precision, recall, F1, calibration, and coverage together.

## Why v2 drops BounceRates and ExitRates

A 50-person shopper simulation against the running API (`test/`) scored 82 visits live, before their outcomes:

- Store `ExitRates` came out around 0.09 for both buyers and non-buyers, against 0.02–0.03 in the UCI data. Exit rate is roughly one divided by pages per visit, and the UCI site averages about 30 product pages per visit while this store has far fewer. The value is outside the trained range, and v1's first split was `ExitRates ≤ 0.040`, so nearly every store visit went down the low-purchase branch.
- On those visits, v1 reached accuracy 50.0%, precision 20.0% and recall 13.8%. The 9-input tree reached 59.8%, 37.5% and 20.7%.

The simulated shoppers are synthetic, so these store numbers only show the direction of the effect, not real performance. v2 trades a little UCI recall and F1 for inputs that mean the same thing in both places, and it no longer needs completed-session history before it can score a visit. Both rates are still computed as diagnostics.

The underlying limitation remains: every input describes UCI's site, where visits are much longer than this store's. The lasting fix is retraining on consented Scent Intelligence outcomes.

## Contract and release decision

- Active artifact: `model/decision_tree/tracker_compatible_model.pkl`.
- Reproducible training entry point: `python model/decision_tree/train_tracker_model.py`.
- Feature contract: `store-session-v2` with the ordered 9 inputs used by `backend/apps/tracking/features.py`: `Administrative`, `Administrative_Duration`, `Informational`, `Informational_Duration`, `ProductRelated`, `ProductRelated_Duration`, `Month`, `VisitorType`, `Weekend`.
- The artifact is a CART tree with entropy splits, maximum depth 8, minimum leaf size 5, and threshold `0.5`. Its first split is `Administrative_Duration ≤ 0.029` (information gain 0.0773).
- The backend validates the model type, feature contract, feature order, and required tree fields before serving predictions, so a v1 artifact is rejected.
- Keep the model as a monitored baseline until consented Scent Intelligence sessions provide enough real outcomes for a store-specific evaluation.

## Feature responsibility

| Feature group | Source | Frontend responsibility |
| --- | --- | --- |
| Administrative / Informational / ProductRelated counts and durations | `PAGE_VIEW` and `PAGE_DURATION` events grouped by `page_type` | Classify routes consistently and send elapsed seconds on route exit |
| Month / Weekend | Session start timestamp in the supplied timezone | Send a valid IANA timezone |
| VisitorType | Account and pseudonymous visitor history | Persist a random visitor UUID where consent permits |

`BounceRates`, `ExitRates`, `PageValues`, `SpecialDay`, device/browser labels, region, traffic source, and interaction totals remain diagnostic values. They are not passed to the active tree because their meanings or collection coverage do not match the store-session contract.

An active session can be scored once its page-view and duration telemetry is available. Sessions with a known purchase outcome are rejected to prevent hindsight predictions. Because this tree was evaluated on completed UCI sessions, active-session predictions are exploratory and have not been validated on partial sessions or Scent Intelligence outcomes. The prediction endpoint returns `409` with `WAITING_FOR_SESSION_DATA` or `INCOMPLETE_SESSION_DATA` when inputs are not ready; the admin reads readiness from the feature endpoint and disables Predict until they are.
