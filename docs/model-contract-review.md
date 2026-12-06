# Model contract review: store-session decision tree

## Scope

The active backend artifact is a from-scratch CART decision tree trained on the balanced UCI training file with the exact `store-session-v1` feature order. Metrics below come from the original, naturally imbalanced 20% holdout of 2,466 sessions.

These are completed-session UCI results, not store outcomes. They do not measure active-session behavior or Scent Intelligence perfume shoppers.

## Held-out metrics

| Metric | Active decision tree |
| --- | ---: |
| Version | `cart-store-session-entropy-d8-v1` |
| Decision threshold | 0.500 |
| Accuracy | 65.33% |
| Precision | 25.94% |
| Recall | 66.75% |
| F1 | 37.36% |
| Specificity | 65.07% |
| False positives | 728 |
| False negatives | 127 |

The held-out purchase rate is 15.49%. Accuracy alone is not sufficient because the no-purchase class is the majority class; monitor precision, recall, F1, calibration, and coverage together.

## Contract and release decision

- Active artifact: `model/decision_tree/tracker_compatible_model.pkl`.
- Reproducible training entry point: `python model/decision_tree/train_tracker_model.py`.
- Feature contract: `store-session-v1` with the ordered 11 inputs used by `backend/apps/tracking/features.py`.
- The artifact is a CART tree with entropy splits, maximum depth 8, minimum leaf size 5, and threshold `0.5`.
- The backend validates the model type, feature contract, feature order, and required tree fields before serving predictions.
- Keep the model as a monitored baseline until consented Scent Intelligence sessions provide enough real outcomes for a store-specific evaluation.

## Feature responsibility

| Feature group | Source | Frontend responsibility |
| --- | --- | --- |
| Administrative / Informational / ProductRelated counts and durations | `PAGE_VIEW` and `PAGE_DURATION` events grouped by `page_type` | Classify routes consistently and send elapsed seconds on route exit |
| Month / Weekend | Session start timestamp in the supplied timezone | Send a valid IANA timezone |
| VisitorType | Account and pseudonymous visitor history | Persist a random visitor UUID where consent permits |
| BounceRates / ExitRates | Backend aggregation from prior completed sessions | Send canonical events; do not send model feature values directly |

`PageValues`, `SpecialDay`, device/browser labels, region, traffic source, and interaction totals remain diagnostic values. They are not passed to the active tree because their meanings or collection coverage do not match the store-session contract.

An active session can be scored once its required telemetry and history are available. Sessions with a known purchase outcome are rejected to prevent hindsight predictions. Because this tree was evaluated on completed UCI sessions, active-session predictions are exploratory and have not been validated on partial sessions or Scent Intelligence outcomes. The prediction endpoint returns `409` with `WAITING_FOR_SESSION_DATA`, `WAITING_FOR_HISTORY`, or `INCOMPLETE_SESSION_DATA` when inputs are not ready; the admin reads readiness from the feature endpoint and disables Predict until they are.
