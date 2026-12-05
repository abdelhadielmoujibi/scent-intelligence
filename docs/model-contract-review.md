# Model contract review: history rates

## Scope

This is an offline comparison between the deployed-contract UCI benchmark and a nine-feature candidate that removes `BounceRates` and `ExitRates`. Both are evaluated on the same stratified 20% held-out split (2,466 visits) from the original 12,330-row UCI Online Shoppers dataset. The remaining train/validation partition and random seeds match `train_tracker_model.py`; each model selects its decision threshold on validation data.

These are completed-session UCI results, not store outcomes. They do not measure active-session behavior. In particular, dropping the history-rate inputs does not make the model ready for customer-facing or live-session use.

## Held-out metrics

| Metric | Current `store-session-v1` (11 features) | No-history candidate (9 features) |
| --- | ---: | ---: |
| Version | `xgb-tracker-d5-t89-v1` | `xgb-no-history-d3-t111-v1` |
| Decision threshold | 0.235 | 0.250 |
| Accuracy | 77.13% | 79.85% |
| Precision | 34.47% | 37.02% |
| Recall | 52.88% | 42.93% |
| F1 | 41.74% | 39.76% |
| Log loss | 0.36595 | 0.37031 |
| Brier score | 0.11531 | 0.11629 |
| False positives | 384 | 279 |
| False negatives | 180 | 218 |

The dataset's held-out purchase rate is 15.49%. The candidate has higher accuracy and precision, but lower recall and F1, with slightly worse log loss and Brier score. Its higher accuracy partly reflects the majority no-purchase class; accuracy alone does not establish that the candidate is preferable. Thresholds were selected independently on validation data, so compare the chosen policies as well as the probability metrics.

## Contract and release decision

- Candidate features: `Administrative`, `Administrative_Duration`, `Informational`, `Informational_Duration`, `ProductRelated`, `ProductRelated_Duration`, `Month`, `VisitorType`, and `Weekend`.
- Candidate artifact: `model/xgboost/no_history_candidate.pkl`; comparison output: `model/xgboost/no_history_candidate_metrics.json`.
- The artifact declares `feature_contract_version: store-session-no-history-v1` and `deployed: false`.
- Backend inference remains pinned to `store-session-v1` and its 11-feature order. It rejects a mismatched artifact instead of silently scoring it.
- Keep the candidate offline. Before reconsidering deployment, collect consented store sessions, evaluate both contracts on a held-out time-based store split with known purchase outcomes, report coverage and calibration, and review cold-start readiness for missing current-session features.
- A separate active-session model needs event-time store examples and leakage-safe labels. Completed-session UCI rows do not provide that evidence.

Reproduce the candidate and report with:

```bash
python model/xgboost/train_no_history_candidate.py
```
