# Scent Intelligence

Scent Intelligence is a perfume storefront with a Django/PostgreSQL backend and a purchase-intent model. This README records what is implemented today, how to run it, the current model contract and limitations, and the work still needed before model scores should affect customer experiences.

## Project status

| Area | Current state |
| --- | --- |
| Storefront | Next.js storefront is present with an ABIR sample catalog and browser-side cart. Product and cart flows have not yet been switched to Django APIs. |
| Backend | Django REST Framework APIs exist for accounts, catalog, cart, orders, tracking, predictions, and admin metrics. |
| Database | PostgreSQL 16 runs through Docker Compose. Migrations are used for backend schema changes. |
| Tracking | Browser sessions and events are recorded. Page views, page durations, interactions, outcomes, and context are used for session features. |
| Model | A tracker-compatible XGBoost artifact is integrated. It uses the `store-session-v1` feature contract and is mounted read-only into the backend container. |
| Admin ML view | Shows model/training metrics, live metrics, predictions, observed outcomes, session features/readiness, and admin-only suggested next steps. |
| Customer strategies | Suggestions are informational for admins. No price changes, messages, or storefront interventions are triggered automatically. |

### Known gaps

- The tracked-session list API currently returns sessions belonging to the signed-in account. The admin prediction list and model metrics are global, but the admin session table does not yet provide a complete all-customer session view.
- Live model metrics will be empty or noisy until the store has accumulated enough predictions and completed outcomes.
- The initial UCI model benchmark is not proof of performance on perfume shoppers. Monitor it against Scent Intelligence outcomes before using predictions to make customer-facing decisions.
- Bounce and exit rates are pooled across completed store sessions, not computed from one customer's history. Their minimum-history requirements can delay predictions during cold start.
- The frontend catalog and cart still use local sample/browser data; the store APIs and storefront need an integration pass.

## Architecture and repository map

```text
frontend/                       Next.js storefront, admin dashboard, API proxy routes
backend/config/                 Django settings, URLs, admin configuration
backend/apps/accounts/          Accounts, authentication, roles
backend/apps/catalog/           Perfume products and categories
backend/apps/cart/               Cart APIs and models
backend/apps/orders/             Checkout, order snapshots, stock handling
backend/apps/tracking/           Shopping sessions, events, feature aggregation
backend/apps/predictions/        Model loading, inference, prediction metrics
model/xgboost/                   Saved model artifacts and training script/notebooks
docs/frontend-tracking-api-contract.md
                                Event, feature, and readiness contract
docker-compose.yml               PostgreSQL, Django, cleanup worker, frontend
```

The Next.js API routes proxy browser requests to Django. Django owns authentication, catalog/order rules, tracking persistence, model inference, and admin metrics. The inference code is kept separate from notebook/training code; Django loads the serialized artifact and does not train during requests.

## Run locally

1. Copy `.env.example` to `.env` and set a private `DJANGO_SECRET_KEY`, database password, and admin credentials.
2. From this directory run:

   ```sh
   docker compose up --build
   ```

3. On a new database, create the administrator once:

   ```sh
   docker compose exec web sh -c 'python manage.py createsuperuser --noinput --username "$ADMIN_USERNAME" --email "$ADMIN_EMAIL"'
   ```

   The password is read from `ADMIN_PASSWORD`. Superusers receive the application `ADMIN` role. Skip this if the admin already exists.

| Service | Address |
| --- | --- |
| Storefront | <http://localhost:3000> |
| API | <http://localhost:8000/api/> |
| API documentation | <http://localhost:8000/api/docs/> |
| Django admin | <http://localhost:8000/admin/> |
| PostgreSQL | `localhost:5432` |

The browser API base URL defaults to `http://localhost:8000/api` (`NEXT_PUBLIC_API_BASE_URL`). Django browser origins are controlled by `CORS_ALLOWED_ORIGINS`.

Stop the stack with `docker compose down`. PostgreSQL data remains in the `postgres_data` volume. `docker compose down -v` also deletes that data.

## Backend APIs

Protected requests use `Authorization: Bearer <access-token>`.

| Area | Routes | Notes |
| --- | --- | --- |
| Auth | `POST /api/auth/signup/`, `POST /api/auth/login/`, `POST /api/auth/token/refresh/`, `GET /api/auth/me/` | Public registration creates customers. Admin role assignment is controlled separately. |
| Catalog | `GET /api/categories/`, `GET /api/products/`, `GET /api/products/{id}/` | Search products with `?search=`. Catalog writes require admin access. |
| Cart | `GET /api/cart/`, `POST /api/cart/items/`, `PATCH|DELETE /api/cart/items/{id}/` | Registered-customer cart APIs. |
| Orders | `POST /api/orders/checkout/`, `GET /api/orders/`, `GET /api/orders/{id}/` | Checkout validates server-side price/stock and records order snapshots. |
| Admin orders | `PATCH /api/orders/admin/{id}/status/` | Admin-only; cancellation restores stock once. |
| Tracking | `POST /api/tracking/sessions/`, `POST /api/tracking/events/`, `POST /api/tracking/sessions/{id}/end/` | Session token is opaque; do not include personal information in events. |
| Features | `GET /api/tracking/sessions/{id}/features/` | Owner/admin or guest session-token access; includes feature vector and prediction readiness. |
| Prediction | `POST /api/predictions/sessions/{id}/predict/` | Authenticated session owner or admin. Returns a waiting response until session data and history are ready. |
| Admin ML | `GET /api/predictions/admin/predictions/`, `GET /api/predictions/admin/model-metrics/` | Admin-only prediction list and model metrics. |

Tracking event payloads, page classifications, session closure, feature formulas, and API responses are described in [the tracking API contract](docs/frontend-tracking-api-contract.md).

Checkout should include the tracking `session_token` to connect an order to its visit. The server sets the observed `revenue` outcome; predictions are stored separately and never treated as ground truth.

## Model integration and metrics

### Active artifact

- Artifact: `model/xgboost/tracker_compatible_model.pkl`
- Training source: [UCI Online Shoppers Purchasing Intention dataset](https://archive.ics.uci.edu/dataset/468/online)
- Runtime implementation: `backend/apps/predictions/inference.py`
- Contract: `store-session-v1`
- Docker path: `/ml-model/xgboost/tracker_compatible_model.pkl` (read-only mount)
- Model version currently saved: `xgb-tracker-d5-t89-v1`
- Reproducible training entry point: `python model/xgboost/train_tracker_model.py`

The model inputs, in order, are:

```text
Administrative
Administrative_Duration
Informational
Informational_Duration
ProductRelated
ProductRelated_Duration
BounceRates
ExitRates
Month
VisitorType
Weekend
```

The storefront does not have equivalent inputs for the source dataset's revenue-attributed `PageValues`, special-day calendar, and numeric OS/browser/region/traffic codes. These are excluded instead of being assigned guessed values. Backend-only diagnostic fields can still appear in the feature inspection response, but only `feature_order` is passed to inference.

### Saved held-out benchmark

Current artifact metrics are from the original, naturally imbalanced dataset. Tree depth and round count were selected on validation log loss; the class threshold was selected on validation F1; the following results are from a separate held-out test split of 2,466 sessions:

| Metric | Held-out result |
| --- | ---: |
| Accuracy | 77.1% |
| Precision | 34.5% |
| Recall | 52.9% |
| F1 | 41.7% |
| Specificity | 81.6% |
| Log loss | 0.366 |
| Purchase rate in test split | 15.5% |
| Decision threshold | 23.5% |

Confusion matrix (actual rows, predicted columns): 1,700 true negatives, 384 false positives, 180 false negatives, and 202 true positives. This is a general online-shopping benchmark, not Scent Intelligence production performance. The dashboard separates saved training/test metrics from live store metrics.

Retrain after changing the contract or feature formulas. The script requires `numpy`, `pandas`, and `scikit-learn`; it keeps the original class distribution and saves the new artifact at the path above. Recheck test metrics and the decision threshold before deploying a replacement.

## Prediction readiness and 422/409 handling

Predictions are for completed sessions. The admin must inspect a session before Predict is enabled. The API also checks readiness again at prediction time to handle changes since inspection.

Readiness states:

- `WAITING_FOR_SESSION_DATA`: the session is active; end it and record final `PAGE_DURATION` events first.
- `WAITING_FOR_HISTORY`: prior completed-session history is below the minimum needed for rate features.
- `INCOMPLETE_SESSION_DATA`: required page views or durations are missing.
- `READY`: all model inputs are available and the session is complete.
- `MODEL_UNAVAILABLE`: the configured artifact could not be loaded; prediction requests return `503`.

Unavailable inputs do not receive invented zero values. The prediction endpoint returns HTTP `409` and a structured `code`, `detail`, and `readiness` payload while waiting. Artifact/model errors use `503`; a feature-contract mismatch uses a validation error. The dashboard translates waiting states into readable messages and lists the missing model inputs.

Rate support thresholds are configurable:

| Setting | Default | Meaning |
| --- | ---: | --- |
| `TRACKING_MIN_BOUNCE_RATE_SESSIONS` | 10 | Completed prior sessions of the same landing-page type. |
| `TRACKING_MIN_EXIT_RATE_PAGE_VIEWS` | 10 | Prior page views for each page type included in exit-rate calculation. |
| `TRACKING_SESSION_TIMEOUT_MINUTES` | 30 | Inactivity period before abandoned sessions are finalized by the cleanup worker. |

A customer's first completed visit contributes to site-wide historical rates when it matches the page type. One visit does not meet the default minimum by itself; the rates are pooled across visitors, not personalized per user.

## Admin dashboard and customer strategy

The admin ML tab currently shows:

- Artifact availability, version, family, required input names, tree depth/count, and decision threshold.
- Held-out training/test metrics and its confusion matrix.
- Live accuracy, precision, recall, F1, specificity, mean purchase probability, and confusion matrix for predictions from the current model with known outcomes.
- Total sessions, known outcomes, stored predictions, feature vectors, prediction readiness, observed outcomes, and recent stored predictions.
- Per-prediction suggested next steps. Suggestions are admin guidance only:
  - Predicted purchase, outcome pending: make checkout, delivery, and returns information easy to find; do not apply an automatic discount.
  - No purchase signal, outcome pending: keep browsing self-guided and make normal fragrance discovery information available without an interruptive prompt.
  - Purchase outcome recorded: do not show a conversion nudge; use the session for model evaluation and provide normal order information.
  - No-purchase outcome recorded: use it for model evaluation; do not send a follow-up without customer opt-in.

These classes are estimates, not facts about a customer. Do not use them to change prices, hide products, or send unsolicited marketing. Any future customer-facing strategy should be measured against a control group and reviewed using Scent Intelligence outcomes.

## Current implementation details

- Django owns business rules and persistence. Passwords are managed by Django authentication; API auth uses JWT.
- PostgreSQL migrations are the source of truth for schema changes.
- Checkout revalidates price and stock on the server and updates stock transactionally.
- The tracking subsystem stores sessions and raw events. Session features are calculated from event history at request time; there is no separate per-customer feature snapshot table.
- Compose includes a periodic cleanup worker that closes inactive sessions and finalizes non-purchase outcomes.
- Admin prediction/metrics endpoints are global and admin-protected. The tracked-session list endpoint currently filters to the signed-in user's sessions; make that query admin-aware before using it for full customer session review.
- The storefront sample catalog and browser cart are not fully connected to the backend catalog/cart/order APIs yet.

## Roadmap: what comes next

Recommended order:

1. **Complete admin session access.** Make the tracking-session list return all sessions to admins while retaining owner-only session visibility for customers. Add pagination/search and basic visitor/session filters.
2. **Connect the storefront to backend commerce APIs.** Replace local sample catalog/cart state with Django catalog/cart data, then verify checkout and session-token outcome attribution end to end.
3. **Collect reliable production telemetry.** Confirm each route sends one canonical page view, duration events on route exit/page hide, and successful cart/checkout interactions. Track readiness reasons and event coverage.
4. **Build a customer visit history view.** Show a registered customer's session timeline, outcomes, and predictions. Keep guest identity pseudonymous; do not expose session tokens or raw visitor IDs.
5. **Evaluate against store outcomes.** Accumulate completed sessions, compare predictions to observed purchases, review confusion matrix and threshold performance, and monitor drift/coverage before acting on scores.
6. **Measure customer strategies.** Start with admin-approved, low-friction suggestions. If any customer-facing intervention is added, use consent-aware delivery and an A/B or holdout group; compare incremental purchases and customer experience, not just model accuracy.
7. **Revisit the feature/model contract.** Consider a model without history-dependent rates for cold-start scoring, or train a separate active-session model once event-by-event store data is available. Do not infer active-session behavior from completed-session UCI rows alone.

## Privacy and operational notes

- Keep secrets in `.env`; do not commit `.env`, passwords, JWTs, or session tokens.
- The backend HMACs first-party visitor UUIDs. Keep event paths and metadata free of names, email addresses, raw search text, and unnecessary personal data.
- Region and visitor identifiers should follow the product's consent/privacy behavior.
- Keep model artifact and preprocessing/feature contract versioned together. Deploy the artifact used by the backend; never retrain during an API request.
