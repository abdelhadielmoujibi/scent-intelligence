# Scent Intelligence

Scent Intelligence is a perfume storefront with a Django/PostgreSQL backend and a purchase-intent model. This README records what is implemented today, how to run it, the current model contract and limitations, and the work still needed before model scores should affect customer experiences.

## Project status

| Area | Current state |
| --- | --- |
| Storefront | Product selection, search, gift finder, and product details use the Django catalog. Authenticated carts and checkout use Django; the local demo fallback is labeled and guest items are reconciled at sign-in. |
| Backend | Django REST Framework APIs exist for accounts, catalog, cart, orders, tracking, predictions, and admin metrics. |
| Database | PostgreSQL 16 runs through Docker Compose. Migrations are used for backend schema changes. |
| Tracking | Browser sessions and events are recorded. Page views, page durations, interactions, outcomes, and context are used for session features. |
| Model | A tracker-compatible from-scratch CART decision-tree artifact is integrated. It uses the 9-input `store-session-v2` feature contract and is mounted read-only into the backend container. |
| Admin ML view | Shows model/training metrics, live metrics, predictions, observed outcomes, session features/readiness, and admin-only suggested next steps. |
| Customer strategies | Coupon experiment: during a consented visit, shoppers the model predicts will not buy are randomly split between a coupon window (default 10% off) and a 20% control group. Results are compared in the Django admin dashboard. See [Coupon offers](#coupon-offers). |

### Known gaps

- Live model metrics will be empty or noisy until the store has accumulated enough predictions and completed outcomes.
- The initial UCI model benchmark is not proof of performance on perfume shoppers. Monitor it against Scent Intelligence outcomes before using predictions to make customer-facing decisions.
- The model is trained on the UCI site, whose visits are much longer than this store's (about 29 product pages per buyer). A shopper simulation (`test/`) shows it under-predicts store buyers. Retrain on consented store outcomes once enough exist.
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
- Contract: `store-session-v2`
- Docker path: `/ml-model/decision_tree/tracker_compatible_model.pkl` (read-only mount)
- Model version currently saved: `cart-store-session-v2-entropy-d8`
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
Month
VisitorType
Weekend
```

The storefront does not have equivalent inputs for the source dataset's revenue-attributed `PageValues`, special-day calendar, and numeric OS/browser/region/traffic codes. These are excluded instead of being assigned guessed values.

`BounceRates` and `ExitRates` were removed in `store-session-v2`. Their values depend on how many pages a visit contains: the UCI site averages about 30 product pages per visit and this store far fewer, so store exit rates (about 0.09) fall outside the range the tree learned (0.02–0.03), and v1's first split was `ExitRates ≤ 0.040`. Without them the model also needs no completed-session history before it can score a visit. Both rates are still computed and shown as diagnostics. Backend-only diagnostic fields can still appear in the feature inspection response, but only `feature_order` is passed to inference.

### Saved held-out benchmark

Current artifact metrics are from the original, naturally imbalanced holdout. The tree is trained on the balanced training file and evaluated on a separate held-out test split of 2,466 sessions:

| Metric | Held-out result |
| --- | ---: |
| Accuracy | 69.5% |
| Precision | 26.4% |
| Recall | 54.2% |
| F1 | 35.5% |
| Specificity | 72.4% |
| Purchase rate in test split | 15.5% |
| Decision threshold | 50.0% |

Confusion matrix (actual rows, predicted columns): 1,508 true negatives, 576 false positives, 175 false negatives, and 207 true positives. The previous 11-input v1 tree scored accuracy 65.3%, precision 25.9%, recall 66.8% and F1 37.4% on the same holdout. This is a general online-shopping benchmark, not Scent Intelligence production performance. The dashboard separates saved training/test metrics from live store metrics.

Retrain after changing the contract or feature formulas. The script requires `numpy`, `pandas`, and `scikit-learn`; it trains with the balanced training file, evaluates the untouched original holdout, and saves the artifact at the path above. Recheck test metrics and the decision threshold before deploying a replacement.

## Prediction readiness and 422/409 handling

Predictions can be requested while a consented session is active once its page-view and duration telemetry is available; no store history is needed. The admin must inspect the session before Predict is enabled, and the API rechecks readiness when the request arrives. A session with a recorded purchase outcome cannot be predicted retroactively.

Readiness states:

- `WAITING_FOR_SESSION_DATA`: the session is active, but required page-view or duration telemetry has not arrived yet.
- `INCOMPLETE_SESSION_DATA`: required page views or durations are missing.
- `READY`: all model inputs are available for an estimate from current session activity.
- `OUTCOME_ALREADY_RECORDED`: the purchase outcome is known, so the API blocks a hindsight prediction.
- `MODEL_UNAVAILABLE`: the configured artifact could not be loaded; prediction requests return `503`.

Unavailable inputs do not receive invented zero values. The prediction endpoint returns HTTP `409` and a structured `code`, `detail`, and `readiness` payload while waiting. Artifact/model errors use `503`; a feature-contract mismatch uses a validation error. The dashboard translates waiting states into readable messages and lists the missing model inputs.

The decision tree was evaluated on completed UCI shopping sessions. An estimate made during an active storefront session uses partial telemetry and has not been validated on partial sessions or Scent Intelligence purchase outcomes; treat it as an exploratory signal.

Tracking settings:

| Setting | Default | Meaning |
| --- | ---: | --- |
| `TRACKING_SESSION_TIMEOUT_MINUTES` | 30 | Inactivity period before abandoned sessions are finalized by the cleanup worker. |
| `TRACKING_MIN_BOUNCE_RATE_SESSIONS` | 10 | Diagnostic only: completed prior sessions needed before the bounce rate is shown. |
| `TRACKING_MIN_EXIT_RATE_PAGE_VIEWS` | 10 | Diagnostic only: prior page views needed before the exit rate is shown. |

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

These classes are estimates, not facts about a customer. Do not use them to hide products or send unsolicited marketing. The only customer-facing action is the coupon experiment below, which runs with a randomized control group.

## Coupon offers

`apps/offers` turns the model's classification into one customer-facing action: a coupon window.

1. While a consented visitor browses, the storefront calls `POST /api/offers/sessions/{id}/evaluate/` (with `X-Session-Token`) after page changes, at most every 20 seconds.
2. Once the visit has at least `OFFER_MIN_PRODUCT_VIEWS` product or category views and every model input is available, the server scores the visit so far with the active model. This decision is made once per session and never changes.
3. Predicted buyers get no coupon (`NOT_TARGETED`). Predicted non-buyers are randomly assigned: `OFFER_CONTROL_SHARE` (default 20%) to `CONTROL` (no coupon), the rest to `TREATMENT`, which receives a single-use `ABIR-XXXXXX` code for `OFFER_PERCENT_OFF`% (default 10) valid for `OFFER_VALID_HOURS` (default 24).
4. The customer sees a coupon window and the code is saved in the bag and applied at checkout. The customer never sees the model score or their experiment group.
5. `POST /api/orders/checkout/` accepts `coupon_code`. The server validates owner, expiry and single use inside the checkout transaction and stores `subtotal`, `discount_amount`, `coupon_code` and `total` on the order. `POST /api/offers/coupons/validate/` lets checkout preview a code.

The **Coupon experiment** panel on the Django admin home compares the purchase rate of the coupon and control groups (finished visits only). Wait for at least 100 finished visits per group before drawing conclusions. Set `OFFER_ENABLED=False` to stop new offers; existing codes stay valid until they expire.

The in-session decision uses the completed-session model on a partial visit. The shopper simulation in `test/` shows that, early in a visit, the model gives almost every visitor a low purchase probability, so in practice most eligible visitors enter the randomized coupon/control split; the comparison stays valid, but targeting is weak until the model is retrained on store outcomes.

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
5. **Measure customer strategies.** The coupon experiment is implemented with a randomized control group (see [Coupon offers](#coupon-offers) and the [strategy experiment protocol](docs/strategy-experiment-protocol.md)). Results accumulate in the Django admin dashboard; no uplift result exists yet.
6. **Revisit the feature/model contract.** The active decision tree uses `store-session-v2` (9 inputs, no history-based rates) and is evaluated on the original UCI holdout. The benchmark is not proof of performance on perfume shoppers; compare future candidates against the same feature order, holdout policy, calibration, coverage, and consented store outcomes before promotion.

## Privacy and operational notes

- Keep secrets in `.env`; do not commit `.env`, passwords, JWTs, or session tokens.
- Analytics collection starts only after an explicit opt-in. The backend HMACs first-party visitor UUIDs and only accepts events for sessions with active consent. Withdrawal stops new collection; previously consented events remain for aggregate measurement as disclosed in the consent control.
- Keep event paths and metadata free of names, email addresses, raw search text, and unnecessary personal data. Region is not sent by the current storefront; timezone is disclosed in the consent prompt and used for local session features.
- Keep model artifact and preprocessing/feature contract versioned together. Deploy only the artifact expected by backend inference; never retrain during an API request.
