# Scent Intelligence delivery plan

This plan turns the root README roadmap into staged work with explicit dependencies and completion criteria. The implementation work for Stages 1 through 7 is in place to the extent local code and offline data allow. Runtime commerce acceptance, store-outcome evidence, an approved customer experiment, and held-out store validation remain explicit release gates.

## Stage 1 - Admin session access

- Return all consented sessions to admins and only account-owned sessions to customers.
- Paginate session lists and support filters for active/completed state, visitor type, observed outcome, and numeric session ID.
- Keep session tokens and visitor UUIDs out of list responses.
- Add filters and previous/next navigation to the admin session table.

**Status:** Implemented.

## Stage 2 - Backend-backed storefront

- Make Django catalog results the source of truth for product listing and detail pages, including products created through the admin interface.
- Make the authenticated Django cart the source of truth; remove the seeded cart item and reconcile guest cart contents explicitly at sign-in.
- Keep checkout confirmation tied to a persisted backend order. Show preview orders only through a clearly labeled demo action.
- Add checkout idempotency and preserve server-side price and inventory validation.
- Verify the server links a successful checkout to its tracking session and records the observed purchase outcome.

**Depends on:** Stage 1 API response conventions.  
**Complete when:** catalog changes appear in storefront pages, cart state matches the backend, duplicate retries do not create duplicate orders, and checkout/session attribution is consistent.

**Status:** Integration code is present. End-to-end acceptance remains pending against a configured and running Django/PostgreSQL stack: admin catalog changes, guest-cart reconciliation, duplicate retries, stock handling, and session attribution.

## Stage 3 - Reliable and consent-aware telemetry

- Require an explicit opt-in before creating a visit ID/session or storing/sending optional analytics.
- Allow consent withdrawal and reject later events, predictions, and feature reads for the withdrawn session.
- Record one canonical page view per route activation, route-exit/page-hide durations, and successful cart/checkout interactions.
- Record only sanitized delivery-error categories and expose aggregate coverage/readiness signals to admins.

**Depends on:** Stage 2 route and commerce flows.  
**Complete when:** representative visits produce the expected event sequence, consent and withdrawal work against the backend, and telemetry coverage/readiness is measurable.

**Status:** Client, API, migration, privacy control, diagnostics, and aggregate coverage views are implemented. Runtime event-sequence acceptance remains pending.

## Stage 4 - Customer visit history

- Add an authenticated customer view of that customer's own consented sessions, observed outcomes, and predictions.
- Reuse owner-scoped APIs and avoid exposing guest visitor identifiers or session tokens.
- Clearly label estimates separately from observed outcomes.

**Depends on:** Stages 1 and 3.  
**Complete when:** customers cannot access another customer's sessions and the page explains prediction status and outcome provenance.

**Status:** Account history UI and owner-scoped API behavior are implemented. Verify account isolation against the running backend as part of Stage 2/3 acceptance.

## Stage 5 - Store-outcome model evaluation

- Accumulate completed sessions with reliable outcomes and current-model predictions.
- Report evaluation sample size, confusion matrix, threshold metrics, prediction coverage, and model version.
- Review calibration and consecutive 30-day score/outcome changes before changing thresholds or deploying a replacement artifact.
- Keep the UCI benchmark separate from store-derived results.

**Depends on:** Stage 3 telemetry and completed commerce flows from Stage 2.  
**Complete when:** store metrics use only known outcomes and identify their model version and sample size; no customer-facing decision relies on the source benchmark alone.

**Status:** Admin metrics API and dashboard are implemented for outcome sample size, confusion matrices, threshold metrics, Brier score, calibration bands, completed-session coverage, and rolling score/outcome summaries. Meaningful store evaluation requires consented completed visits and real observed outcomes; this evidence has not accumulated yet.

## Stage 6 - Measure customer strategies

- Keep current suggestions admin-only while store data is being evaluated.
- Before any customer-facing change, define opt-in eligibility, a randomized control/holdout, outcomes, sample plan, and customer-experience guardrails.
- Compare incremental outcomes rather than relying on prediction accuracy alone.

**Depends on:** Stage 5.  
**Complete when:** an approved experiment has a documented protocol and results, and no strategy changes prices, hides products, or sends unsolicited marketing.

**Status:** Suggestions remain admin-only. The measurement and release protocol is documented in `docs/strategy-experiment-protocol.md`. No experiment is active and no uplift result is claimed.

## Stage 7 - Revisit the model contract

- Assess cold-start performance and the reliability of history-dependent bounce/exit features using store telemetry.
- Compare a reduced cold-start feature contract with a separately trained active-session model where sufficient event-level data exists.
- Version preprocessing, feature order, thresholds, and artifact together; retain readiness explanations for unavailable inputs.

**Depends on:** Stages 3 and 5.  
**Complete when:** a candidate contract is evaluated on held-out store sessions, its limitations are documented, and backend inference rejects mismatched artifacts.

**Status:** An offline no-history candidate is trained and compared on the same held-out UCI completed-session split as the current benchmark. It is marked `deployed: false`, is not an active-session model, and remains outside the runtime contract. Store-based validation is pending. Backend inference continues to reject mismatched feature contracts.

## Delivery practice

For each stage, update API contracts and the root README, preserve role and privacy boundaries, and add automated coverage for the stage's acceptance criteria before release. Do not promote model scores into customer-facing behavior until the evaluation and experiment stages support that decision.
