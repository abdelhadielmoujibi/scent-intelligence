# Customer strategy measurement protocol

## Current state

One customer-facing strategy is implemented: the **coupon experiment** (`backend/apps/offers`).

- Eligible population: consented visits with at least `OFFER_MIN_PRODUCT_VIEWS` product/category views that the model, scoring the visit in progress, predicts will not purchase. Predicted buyers are excluded (`NOT_TARGETED`).
- Randomization unit: the shopping session, assigned once and stored in `SessionOffer.arm`. `OFFER_CONTROL_SHARE` (default 20%) is the control group (no coupon); the rest see a single-use coupon of `OFFER_PERCENT_OFF`% (default 10%).
- Primary outcome: purchase completion per finished session in each arm, shown in the Django admin "Coupon experiment" panel with the difference in percentage points.
- Not yet set: sample-size target, minimum run time and analysis date (step 5 below). Decide these before reading the results; the dashboard warns while either arm has fewer than 100 finished visits.
- Stop by setting `OFFER_ENABLED=False`. Prices and product visibility are never changed; the coupon is the only intervention.

No uplift result exists yet.

## Before a customer-facing strategy can run

1. Name one low-friction customer experience change and document why it is eligible for the intended audience. Keep model scores advisory; do not use them to deny service, change prices, or hide products.
2. Define the eligible population, the randomization unit, and an equal-treatment control. Assign each eligible, analytics-consented unit once and retain its assignment for the experiment. Do not enroll customers who have declined analytics.
3. Write the hypothesis and primary measure before launch. Use purchase completion per eligible unit in a fixed attribution window as the primary outcome. Report absolute percentage-point lift and uncertainty, plus the number of eligible units and known outcomes in each arm.
4. Set customer-experience guardrails before launch: checkout completion, cancellations/refunds where available, strategy dismissal, support complaints, and page performance. Stop if a guardrail crosses its agreed limit or if the strategy breaks checkout or product access.
5. Set the sample target, minimum run time, and analysis date in advance. Do not repeatedly inspect significance or stop early because a temporary result looks favorable. Analyze the assigned groups (intention to treat), including customers who do not use the suggestion.
6. Record the consent copy, strategy version, assignment logic, dates, exclusions, and final results. Keep store outcomes separate from UCI model benchmarks.

## Release gate

No customer-facing intervention should be enabled until the protocol has an approved strategy, control, sample-size plan, success and guardrail measures, and a consent-aware delivery path. A completed-session UCI benchmark or improved model accuracy does not establish that an intervention helps customers.
