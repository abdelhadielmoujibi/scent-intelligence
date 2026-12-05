# Customer strategy measurement protocol

## Current state

Purchase-intent suggestions are visible only in the authenticated admin dashboard. They do not change prices, product visibility, checkout, or customer messaging. There is no active experiment and no uplift result to report.

## Before a customer-facing strategy can run

1. Name one low-friction customer experience change and document why it is eligible for the intended audience. Keep model scores advisory; do not use them to deny service, change prices, or hide products.
2. Define the eligible population, the randomization unit, and an equal-treatment control. Assign each eligible, analytics-consented unit once and retain its assignment for the experiment. Do not enroll customers who have declined analytics.
3. Write the hypothesis and primary measure before launch. Use purchase completion per eligible unit in a fixed attribution window as the primary outcome. Report absolute percentage-point lift and uncertainty, plus the number of eligible units and known outcomes in each arm.
4. Set customer-experience guardrails before launch: checkout completion, cancellations/refunds where available, strategy dismissal, support complaints, and page performance. Stop if a guardrail crosses its agreed limit or if the strategy breaks checkout or product access.
5. Set the sample target, minimum run time, and analysis date in advance. Do not repeatedly inspect significance or stop early because a temporary result looks favorable. Analyze the assigned groups (intention to treat), including customers who do not use the suggestion.
6. Record the consent copy, strategy version, assignment logic, dates, exclusions, and final results. Keep store outcomes separate from UCI model benchmarks.

## Release gate

No customer-facing intervention should be enabled until the protocol has an approved strategy, control, sample-size plan, success and guardrail measures, and a consent-aware delivery path. A completed-session UCI benchmark or improved model accuracy does not establish that an intervention helps customers.
