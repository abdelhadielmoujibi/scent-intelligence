# Frontend tracking API contract

Base URL for local development: `http://localhost:8000/api`

The browser must obtain explicit analytics opt-in before creating a tracking session or visitor ID. Session creation requires `analytics_consent: true`; event and feature APIs reject sessions without active consent. The browser can withdraw consent through the endpoint below. The backend HMACs the random first-party visitor UUID and does not store the raw UUID. Do not put names, email addresses, raw search text, or other personal data into event paths or metadata.

## 1. Start a shopping session

`POST /tracking/sessions/`

Request:

```json
{
  "analytics_consent": true,
  "visitor_id": "a UUID generated once per browser and persisted first-party",
  "timezone_name": "Africa/Casablanca",
  "traffic_type": "direct",
  "region": "MA"
}
```

`analytics_consent` is required and must be `true`. A false or missing value is rejected. `visitor_id`, `timezone_name`, `traffic_type`, and `region` are optional; the current storefront sends the first three only after opt-in and does not send region. Use `crypto.randomUUID()` for `visitor_id` and `Intl.DateTimeFormat().resolvedOptions().timeZone` for the timezone. Region is a coarse ISO 3166-1 alpha-2 country code and should only be sent after explicit opt-in. `traffic_type` accepts `direct`, `organic_search`, `paid_search`, `social`, `email`, `referral`, `campaign`, or `other`. Do not infer detailed campaign/source values from private user data.

Response (`201`):

```json
{
  "id": 42,
  "session_token": "opaque-session-token",
  "visitor_type": "New_Visitor",
  "operating_system": "Windows",
  "browser": "Chrome",
  "region": "MA",
  "traffic_type": "direct",
  "timezone_name": "Africa/Casablanca",
  "started_at": "2026-12-02T12:00:00Z",
  "ended_at": null,
  "revenue": null
}
```

Persist `id` and `session_token` for the active shopping session. Treat the session token as a secret; send it only to this API over HTTPS in production. The backend classifies browser/OS from the request User-Agent. `visitor_type` is `Other` if no stable visitor UUID or signed-in account is available.

### List shopping sessions

`GET /tracking/sessions/`

Authenticated customers receive only sessions linked to their account. An authenticated `ADMIN` receives sessions across visitors. Anonymous callers receive an empty list. List responses are paginated and omit the session token and visitor UUID/hash.

An account can request `?owner=self` to retrieve only that account's consented session history, including when the account has the `ADMIN` role.

Optional query parameters:

| Parameter | Values | Purpose |
| --- | --- | --- |
| `page` | Positive integer | Page number; defaults to `1`. |
| `page_size` | `1`–`100` | Results per page; defaults to `25`. |
| `q` | Numeric session ID | Find one session by its database ID. |
| `status` | `active`, `completed` | Filter by whether the session has ended. |
| `visitor_type` | `New_Visitor`, `Returning_Visitor`, `Other` | Filter by visitor classification. |
| `outcome` | `purchased`, `no_purchase`, `unknown` | Filter by observed purchase outcome. |

Responses use the standard paginated shape: `count`, `next`, `previous`, and `results`. Each result contains a session summary without the session capability token or raw visitor identifier.

## 2. Send events

`POST /tracking/events/`

Common request:

```json
{
  "session_token": "opaque-session-token",
  "event_type": "PAGE_VIEW",
  "page_type": "PRODUCT",
  "page_path": "/products/rose-noir",
  "product": 17
}
```

`product` is optional and, when supplied, must be the numeric primary key from `GET /products/`. Until the frontend catalog is connected to backend product IDs, omit it. `page_path` must be a relative internal path with no query string. The route taxonomy is `HOME`, `CATEGORY`, `PRODUCT`, `SEARCH`, `CART`, `CHECKOUT`, `ACCOUNT`, and `OTHER`; legacy `ADMINISTRATIVE` and `INFORMATIONAL` categories remain supported for existing candidate features.

Supported event types:

| Event | When to send | Extra fields |
| --- | --- | --- |
| `PAGE_VIEW` | Once when a route becomes active | `page_type`, `page_path`; optional `product` |
| `PAGE_DURATION` | When leaving a route or hiding/closing the page | same page fields and integer `duration_seconds`; duration alone is not a meaningful bounce interaction |
| `PRODUCT_VIEW` | Optional product-specific interaction; avoid duplicating page-view counts | optional `product` |
| `CATEGORY_VIEW` | Optional category-specific interaction | `page_type: CATEGORY` |
| `SEARCH` | Search submitted | no raw query text; page path can identify the search route |
| `ADD_TO_CART` | Item successfully added | optional `product` |
| `REMOVE_FROM_CART` | Item removed | optional `product` |
| `CHECKOUT_STARTED` | Checkout flow begins | `page_type: CHECKOUT` |

The browser must not send `PURCHASE_COMPLETED`; the API rejects it. The backend writes that event only after an order is successfully created.

Example duration request:

```json
{
  "session_token": "opaque-session-token",
  "event_type": "PAGE_DURATION",
  "page_type": "PRODUCT",
  "page_path": "/products/rose-noir",
  "duration_seconds": 38,
  "product": 17
}
```

Success response (`201`) contains the event `id`, `event_type`, page fields, optional product, duration, and `created_at`. The token and internal session foreign key are not returned. Unknown/closed session tokens and events on another signed-in user's session are rejected.

## 3. Consent withdrawal and delivery diagnostics

To stop analytics for an active session, call `POST /tracking/sessions/{id}/consent/`:

```json
{ "session_token": "opaque-session-token", "analytics_consent": false }
```

The server records the withdrawal time and rejects later events and predictions for that session. The browser also stops local collection and removes its visitor ID and telemetry buffer. Events collected before withdrawal remain available for the store's aggregate measurement, as described in the consent control.

The browser may report a sanitized delivery error with `POST /tracking/delivery-errors/` and `{ "session_token": "...", "error_code": "NETWORK" }`. Allowed codes are `NETWORK`, `HTTP_4XX`, and `HTTP_5XX`; request URLs, tokens, visitor IDs, and error text are not included in the diagnostic record. Reporting is accepted only while session consent is active.

## 4. Checkout and session close

Authenticated checkout: `POST /orders/checkout/` with `Authorization: Bearer <access-token>`. Include the optional `session_token` alongside the existing checkout/shipping fields. A successful order marks the session `revenue: true`, sets `ended_at`, and records `PURCHASE_COMPLETED` on the server. Do not mark a purchase from a client-side thank-you page alone.

Also send a unique `Idempotency-Key` header for each checkout attempt. A retry with the same key and shipping/session payload returns the original order without reserving stock or recording the purchase twice. Reusing a key with a different payload returns `409 IDEMPOTENCY_KEY_REUSED`. Keep the same key when retrying after a timeout; start a new key only for a new checkout attempt.

If a session ends without checkout, call `POST /tracking/sessions/{id}/end/`:

```json
{ "session_token": "opaque-session-token" }
```

This closes the session and sets `revenue: false` if the outcome is still unknown. For sessions abandoned by closing the browser, backend rate calculations treat them as completed after `TRACKING_SESSION_TIMEOUT_MINUTES` of inactivity (30 minutes by default). Compose runs a cleanup worker every 60 seconds to materialize `ended_at` and `revenue: false` for training labels. Outside Compose, schedule `python manage.py close_inactive_sessions` periodically.

## 5. Inspect candidate features (debug/admin integration)

`GET /tracking/sessions/{id}/features/`

Send `X-Session-Token: <opaque-session-token>` for guest sessions. An authenticated session owner or admin can also read it. Example response:

```json
{
  "feature_contract_version": "store-session-v2",
  "prediction_as_of": "2026-12-02T12:01:31Z",
  "feature_order": ["Administrative", "Administrative_Duration", "Informational", "Informational_Duration", "ProductRelated", "ProductRelated_Duration", "Month", "VisitorType", "Weekend"],
  "features": {
    "Administrative": 0,
    "Administrative_Duration": 0,
    "Informational": 1,
    "Informational_Duration": 14,
    "ProductRelated": 2,
    "ProductRelated_Duration": 38,
    "BounceRates": 0.2,
    "ExitRates": 0.35,
    "PageValues": 3.0,
    "SpecialDay": 0.0,
    "Month": "December",
    "OperatingSystems": "Windows",
    "Browser": "Chrome",
    "Region": "MA",
    "TrafficType": "direct",
    "VisitorType": "New_Visitor",
    "Weekend": false,
    "SessionDurationSeconds": 91,
    "SearchCount": 0,
    "AddToCartCount": 1,
    "RemoveFromCartCount": 0,
    "CheckoutStartedCount": 0,
    "PageViewCount": 3,
    "SinglePageSessionProxy": false,
    "ExitPageType": "PRODUCT"
  },
  "unavailable_features": {},
  "prediction_readiness": {"ready": true, "state": "READY", "detail": "Required inputs are available for an estimate from current session activity.", "missing_features": [], "reasons": {}},
  "observed_outcome": null,
  "prediction": { "class": null, "probability": null, "model_version": null }
}
```

Zeros mean the session has page telemetry and no views/duration in that category. `null` plus `unavailable_features` means a rate denominator or required event data is not available yet. `feature_order` lists the exact `store-session-v2` inputs; other returned values are diagnostic only. `observed_outcome` is ground truth and must never be passed to a live prediction as an input. The frontend normally does not need to call this endpoint.

## Feature formulas and ownership

These definitions are Scent Intelligence calculations over the events this store collects; some (notably rates) approximate the source dataset's definitions. Frontend sends raw observations; backend owns aggregation. Inference uses only the ordered 9 `store-session-v2` keys. `PageValues`, `SpecialDay`, device/browser labels, region, traffic source, and interaction totals remain diagnostic or collection data and are not model inputs. `ExitPageType` and `SinglePageSessionProxy` are diagnostic fields.

### BounceRates (diagnostic only since store-session-v2)

Both rates below are still computed and shown, but they are not model inputs: their values depend on pages per visit, which is far lower in this store than on the UCI site the model was trained on (see `docs/model-contract-review.md`).

A completed session is a bounce when it has exactly one `PAGE_VIEW` and no meaningful interaction. Meaningful interactions are `CATEGORY_VIEW`, `SEARCH`, `ADD_TO_CART`, `REMOVE_FROM_CART`, and `CHECKOUT_STARTED`. `PAGE_DURATION` alone does not count. Product/category view events are not needed if the frontend already sends one `PAGE_VIEW` for each route.

For a live prediction, use earlier completed sessions only. For the current session's landing page type:

`BounceRates = earlier bounced sessions with this landing page type / earlier completed sessions with this landing page type`

Leave it `null` until at least `TRACKING_MIN_BOUNCE_RATE_SESSIONS` prior completed sessions share the landing page type (default 10). Do not use the current session's eventual bounce label as an input to its own live prediction.

### ExitRates (diagnostic only since store-session-v2)

An exit is the last `PAGE_VIEW` in a completed session. For each distinct page type viewed so far in the current session:

`page type exit rate = earlier completed sessions whose last page has this type / earlier PAGE_VIEW events with this type`

`ExitRates` is the unweighted average of those page-type rates. Use only sessions completed before the current prediction time; exclude the current session and future events. Include only page types with at least `TRACKING_MIN_EXIT_RATE_PAGE_VIEWS` prior views (default 10); if no viewed page type meets that threshold, return `null`. This measures exits after browsing and is separate from the bounce definition.

### PageValues

The backend owns this initial configurable mapping; frontend must never send values:

| Page type | Value |
| --- | ---: |
| HOME | 0.2 |
| CATEGORY | 1.0 |
| PRODUCT | 3.0 |
| SEARCH | 1.5 |
| CART | 4.0 |
| CHECKOUT | 5.0 |
| ACCOUNT | 0.5 |

`PageValues = average configured value across distinct mapped page types viewed so far in the current session`. Use `PAGE_VIEW` page types plus typed `CATEGORY_VIEW`, `SEARCH`, cart, and checkout surface events; the storefront uses overlays and in-page category filters instead of separate routes for some of these surfaces. Unknown types are ignored; return `null` if there are no mapped page types. These are custom starting proxies, not UCI values.

### Frontend responsibilities

- Start one backend session and retain its `id` and opaque `session_token` for the active visit.
- Send exactly one `PAGE_VIEW` per route activation, with the canonical page type and path. Avoid sending query strings or personal data in paths.
- Send interaction events only when the action succeeds. Do not send a client-authored `PURCHASE_COMPLETED`; checkout records that server-side.
- Send `PAGE_DURATION` on route exit/page hide for duration features, without treating it as a bounce interaction.
- Call the session-end endpoint on a deliberate exit when possible. Browser closes are unreliable; backend must also close abandoned sessions using a documented inactivity timeout before treating them as completed.
- Never send `BounceRates`, `ExitRates`, `PageValues`, or a page-value score. Those are calculated by backend.

### Backend responsibilities

- Add the canonical page types and preserve route/event timestamps. Store a backend-owned configurable PageValues mapping.
- Define session completion consistently (explicit end plus an inactivity timeout); incomplete sessions must not be labeled non-purchases or included in completed-session rate denominators.
- At prediction time, calculate BounceRates and ExitRates only from earlier completed application sessions and PageValues only from the current session's observed page types/surface events to date.
- Return `null` below the configured minimum denominators. The feature endpoint also reports `prediction_readiness`; the admin should wait until it is ready before requesting inference.
- Keep `revenue`, purchase outcome, final exit page, and future events out of live model input. Retrain and evaluate the model on application-derived features before enabling inference.

## Other candidate features and collection responsibility

| Candidate feature | Source | Frontend work |
| --- | --- | --- |
| Administrative / Informational / ProductRelated counts and durations | `PAGE_VIEW` + `PAGE_DURATION` grouped by `page_type` | Classify routes consistently and send elapsed seconds on route exit |
| Month / Weekend | Session start timestamp in supplied timezone | Send valid IANA timezone |
| VisitorType | Authenticated account and pseudonymous visitor UUID history | Persist a random UUID where consent permits |
| OperatingSystems / Browser | Request User-Agent | None |
| Region | Coarse country code | Optional, subject to privacy/consent; otherwise omit |
| TrafficType | First-party entry/referral classification | Set broad allowed category or omit |
| Search/cart/checkout interaction counts | Event stream | Send corresponding events after successful UI/API actions |
| SpecialDay | Backend calendar | Black Friday is included automatically each year; optional dates can be configured for other promotions |
| BounceRates / ExitRates / PageValues | Backend aggregation from prior completed sessions and current observed page types | No frontend feature values; send canonical events only |

`SpecialDay` is a proximity score: `1.0` on a configured special date, declining linearly to `0.0` at the edge of `SPECIAL_DAY_WINDOW_DAYS`. Black Friday (the day after the fourth Thursday of November) is included automatically. Add other dates through `SPECIAL_DAY_DATES` in `.env` if needed.

The backend feature builder implements `store-session-v2` (9 inputs); its inference artifact is `model/decision_tree/tracker_compatible_model.pkl`, reproducibly trained by `model/decision_tree/train_tracker_model.py`. It uses the UCI source dataset's original class balance for the holdout evaluation and excludes features whose meanings or encodings do not match the store's observations. Store-based evaluation is still required before customer-facing use. An active session can be scored once all required telemetry and history are available; a session with a recorded outcome is rejected with `OUTCOME_ALREADY_RECORDED`. The decision tree was evaluated on completed UCI sessions, so active-session scores are exploratory and not validated on partial-session data. `POST /predictions/sessions/{id}/predict/` returns `409` with `WAITING_FOR_SESSION_DATA`, `WAITING_FOR_HISTORY`, or `INCOMPLETE_SESSION_DATA` when inputs are not ready. The admin reads readiness from the feature endpoint and disables Predict until it is ready. Any feature change requires a new contract/model version and evaluation.
