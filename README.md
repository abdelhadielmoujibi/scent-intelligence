# Scent Intelligence

Scent Intelligence is a perfume storefront with a Django/PostgreSQL backend and a purchase-intent model. This README records what is implemented today, how to run it, the current model contract and limitations, and the work still needed before model scores should affect customer experiences.

## Project status

| Area | Current state |
| --- | --- |
| Storefront | Product selection, search, gift finder, and product details use the Django catalog. Authenticated carts and checkout use Django; the local demo fallback is labeled and guest items are reconciled at sign-in. |
| Backend | Django REST Framework APIs exist for accounts, catalog, cart, orders, tracking, predictions, and admin metrics. |
| Database | PostgreSQL 16 runs through Docker Compose. Migrations are used for backend schema changes. |
| Tracking | Browser sessions and events are recorded. Page views, page durations, interactions, outcomes, and context are used for session features. |
| Model | A tracker-compatible from-scratch CART decision-tree artifact is integrated. It uses the `store-session-v1` feature contract and is mounted read-only into the backend container. |
| Admin ML view | Shows model/training metrics, live metrics, predictions, observed outcomes, session features/readiness, and admin-only suggested next steps. |
| Customer strategies | Suggestions are informational for admins. No price changes, messages, or storefront interventions are triggered automatically. |

### Known gaps

- Live model metrics will be empty or noisy until the store has accumulated enough predictions and completed outcomes.
- The initial UCI model benchmark is not proof of performance on perfume shoppers. Monitor it against Scent Intelligence outcomes before using predictions to make customer-facing decisions.
- Bounce and exit rates are pooled across completed store sessions, not computed from one customer's history. Their minimum-history requirements can delay predictions during cold start.
- The backend-backed storefront and checkout flow still need end-to-end verification against a running Django/PostgreSQL stack, including duplicate checkout retries and session attribution.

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
model/decision_tree/             Saved CART artifact and reproducible training script
Manim/                          Manim animations of the decision-tree and logistic-regression formulas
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

On startup, Compose adds the 16 bundled demo products and their categories if there are no active products in active categories. Existing visible catalog data is left unchanged. The product cards use the bundled frontend artwork and generated bottle illustrations, so a separate image upload is not needed for these demo products.

| Service | Address |
| --- | --- |
| Storefront | <http://localhost:3000> |
| Admin dashboard | <http://localhost:3000/admin/> |
| API | <http://localhost:8000/api/> |
| API documentation | <http://localhost:8000/api/docs/> |
| Django admin | <http://localhost:8000/> (redirects to `/admin/`) |
| PostgreSQL | `localhost:5432` |

For a cloud VM, open ports 3000 and 8000 in its firewall/security group. Compose adds `PUBLIC_IP` (default `145.241.175.207`, from the provided VM log) to Django's allowed hosts; change it in `.env` if the VM IP changes. Add any domain name to `ALLOWED_HOSTS` too. Use `http://<VM-IP>:3000/admin/` for the application dashboard and `http://<VM-IP>:8000/` for Django admin. Create the superuser once as above. If the database already has visible products, the automatic demo seed leaves it alone; add products through the application dashboard in that case.

The storefront calls same-origin Next.js API routes, which proxy requests to Django over the Compose network. Django browser origins are controlled by `CORS_ALLOWED_ORIGINS` for any direct browser-to-API integrations.

Stop the stack with `docker compose down`. PostgreSQL data remains in the `postgres_data` volume. `docker compose down -v` also deletes that data.

## Backend APIs

Protected requests use `Authorization: Bearer <access-token>`.

| Area | Routes | Notes |
| --- | --- | --- |
| Auth | `POST /api/auth/signup/`, `POST /api/auth/login/`, `POST /api/auth/token/refresh/`, `GET /api/auth/me/` | Public registration creates customers. Admin role assignment is controlled separately. |
| Catalog | `GET /api/categories/`, `GET /api/products/`, `GET /api/products/{id}/` | Search products with `?search=`. Catalog writes require admin access. |
| Cart | `GET /api/cart/`, `POST /api/cart/items/`, `PATCH|DELETE /api/cart/items/{id}/` | Registered-customer cart APIs. `custom_note` preserves optional engraving and gift-card details. |
| Orders | `POST /api/orders/checkout/`, `GET /api/orders/`, `GET /api/orders/{id}/` | Checkout requires `Idempotency-Key`, validates server-side price/stock, and records order and customization snapshots. Repeating a successful request with the same key returns the original order. |
| Admin orders | `PATCH /api/orders/admin/{id}/status/` | Admin-only; cancellation restores stock once. |
| Tracking | `POST /api/tracking/sessions/`, `GET /api/tracking/sessions/`, `POST /api/tracking/events/`, `POST /api/tracking/sessions/{id}/end/` | Session listing is paginated; admins can filter all sessions, while customers see only their own. Session tokens and visitor UUIDs are omitted from list responses. |
| Features | `GET /api/tracking/sessions/{id}/features/` | Owner/admin or guest session-token access; includes feature vector and prediction readiness. |
| Prediction | `POST /api/predictions/sessions/{id}/predict/` | Authenticated session owner or admin. Returns a waiting response until session data and history are ready. |
| Admin ML | `GET /api/predictions/admin/predictions/`, `GET /api/predictions/admin/model-metrics/` | Admin-only prediction list and model metrics. |

Tracking event payloads, page classifications, session closure, feature formulas, and API responses are described in [the tracking API contract](docs/frontend-tracking-api-contract.md).

Checkout sends an `Idempotency-Key` so retries cannot create duplicate orders or decrement stock twice. Include the tracking `session_token` to connect a successful order to its visit. The server sets the observed `revenue` outcome; predictions are stored separately and never treated as ground truth. Local preview orders are only created through a clearly labeled demo action and never record a purchase outcome.

## Model integration and metrics

### Active artifact

- Artifact: `model/decision_tree/tracker_compatible_model.pkl`
- Training source: [UCI Online Shoppers Purchasing Intention dataset](https://archive.ics.uci.edu/dataset/468/online)
- Runtime implementation: `backend/apps/predictions/inference.py`
- Contract: `store-session-v1`
- Docker path: `/ml-model/decision_tree/tracker_compatible_model.pkl` (read-only mount)
- Model version currently saved: `cart-store-session-entropy-d8-v1`
- Reproducible training entry point: `python model/decision_tree/train_tracker_model.py`

The active artifact is a CART decision tree implemented from scratch with entropy splits, maximum depth 8, and minimum leaf size 5. It uses the store-session feature order below and a decision threshold of `0.5`.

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

Current artifact metrics are from the original, naturally imbalanced holdout. The tree is trained on the balanced training file and evaluated on a separate held-out test split of 2,466 sessions:

| Metric | Held-out result |
| --- | ---: |
| Accuracy | 65.3% |
| Precision | 25.9% |
| Recall | 66.8% |
| F1 | 37.4% |
| Specificity | 65.1% |
| Purchase rate in test split | 15.5% |
| Decision threshold | 50.0% |

Confusion matrix (actual rows, predicted columns): 1,356 true negatives, 728 false positives, 127 false negatives, and 255 true positives. This is a general online-shopping benchmark, not Scent Intelligence production performance. The dashboard separates saved training/test metrics from live store metrics.

Retrain after changing the contract or feature formulas. The script requires `numpy`, `pandas`, and `scikit-learn`; it trains with the balanced training file, evaluates the untouched original holdout, and saves the artifact at the path above. Recheck test metrics and the decision threshold before deploying a replacement.

## Prediction readiness and 422/409 handling

Predictions can be requested while a consented session is active once its required telemetry and history are available. The admin must inspect the session before Predict is enabled, and the API rechecks readiness when the request arrives. A session with a recorded purchase outcome cannot be predicted retroactively.

Readiness states:

- `WAITING_FOR_SESSION_DATA`: the session is active, but required page-view or duration telemetry has not arrived yet.
- `WAITING_FOR_HISTORY`: prior completed-session history is below the minimum needed for rate features.
- `INCOMPLETE_SESSION_DATA`: required page views or durations are missing.
- `READY`: all model inputs are available for an estimate from current session activity.
- `OUTCOME_ALREADY_RECORDED`: the purchase outcome is known, so the API blocks a hindsight prediction.
- `MODEL_UNAVAILABLE`: the configured artifact could not be loaded; prediction requests return `503`.

Unavailable inputs do not receive invented zero values. The prediction endpoint returns HTTP `409` and a structured `code`, `detail`, and `readiness` payload while waiting. Artifact/model errors use `503`; a feature-contract mismatch uses a validation error. The dashboard translates waiting states into readable messages and lists the missing model inputs.

The decision tree was evaluated on completed UCI shopping sessions. An estimate made during an active storefront session uses partial telemetry and has not been validated on partial sessions or Scent Intelligence purchase outcomes; treat it as an exploratory signal.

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
- Checkout revalidates price and stock on the server, updates stock transactionally, and uses a per-customer idempotency key for safe retries.
- Signed-in cart state comes from Django. Guest items with matching backend products, including personalization notes, are merged on sign-in; unmatched guest items remain saved locally with a notice.
- The tracking subsystem stores sessions and raw events. Session features are calculated from event history at request time; there is no separate per-customer feature snapshot table.
- Compose includes a periodic cleanup worker that closes inactive sessions and finalizes non-purchase outcomes.
- Admin prediction and metrics endpoints are admin-protected. The tracked-session list returns all visitors to admins and owner-scoped results to customers; lists support pagination and filters for session state, visitor type, outcome, and numeric session ID.
- Local guest carts and the sample catalog remain available only in guest/preview mode or as labeled fallbacks when the backend catalog is unavailable.

## Roadmap: what comes next

The delivery plan and acceptance criteria are in [the roadmap plan](docs/roadmap-plan.md). The implementation work now covers the consent boundary, customer visit history, store-evaluation dashboard, safe strategy measurement protocol, and an offline cold-start model candidate. Runtime acceptance still depends on the local commerce stack and real consented store outcomes.

1. **Verify backend commerce end to end.** Storefront catalog, backend cart, guest-cart reconciliation, idempotent checkout, stock validation, and session purchase attribution are implemented. Run the end-to-end acceptance against a configured Django/PostgreSQL stack before treating this stage as verified.
2. **Collect reliable production telemetry.** Explicit opt-in gates session creation, visitor IDs, events, and feature use; users can withdraw consent. Route views, page durations, successful interaction events, sanitized delivery errors, coverage, and readiness signals are implemented. Verify the event sequence against the running commerce stack.
3. **Build a customer visit history view.** The account page shows only the signed-in customer's consented sessions and separates observed outcomes from model estimates. List responses do not contain session tokens or raw visitor IDs.
4. **Evaluate against store outcomes.** The admin dashboard reports outcome sample size, confusion matrix, multiple thresholds, Brier score, calibration bands, prediction coverage, and consecutive 30-day score/outcome summaries. These become store evidence only after consented, completed visits with outcomes accumulate; the UCI benchmark remains separate.
5. **Measure customer strategies.** Suggestions remain admin-only. The [strategy experiment protocol](docs/strategy-experiment-protocol.md) defines the control, outcome, consent, and customer-experience gates required before any customer-facing intervention. No experiment is currently running.
6. **Revisit the feature/model contract.** The active decision tree uses `store-session-v1` and is evaluated on the original UCI holdout. The benchmark is not proof of performance on perfume shoppers; compare future candidates against the same feature order, holdout policy, calibration, coverage, and consented store outcomes before promotion.

## Privacy and operational notes

- Keep secrets in `.env`; do not commit `.env`, passwords, JWTs, or session tokens.
- Analytics collection starts only after an explicit opt-in. The backend HMACs first-party visitor UUIDs and only accepts events for sessions with active consent. Withdrawal stops new collection; previously consented events remain for aggregate measurement as disclosed in the consent control.
- Keep event paths and metadata free of names, email addresses, raw search text, and unnecessary personal data. Region is not sent by the current storefront; timezone is disclosed in the consent prompt and used for local session features.
- Keep model artifact and preprocessing/feature contract versioned together. Deploy only the artifact expected by backend inference; never retrain during an API request.
