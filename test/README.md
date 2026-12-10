# Shopper simulation

These scripts fill the store with realistic, **synthetic** traffic so the model and the admin metrics can be checked end to end on the VM. Everything goes through the real HTTP API, exactly like the storefront. Nothing is written directly into the database.

## What one run does

1. **Creates 50 people.** 60% have an account and log in (`sim-001@sim.scent.test` …). The rest are anonymous visitors. Guests who decide to buy sign up at checkout, as the storefront requires.
2. **Each person makes 1–4 visits**, so later visits are "returning visitor" sessions. In each visit the person:
   - accepts analytics (consent) and opens a tracking session
   - lands on the home page or straight on a product
   - filters categories, searches, opens product pages, and spends time on each page (`PAGE_VIEW` + `PAGE_DURATION`)
   - adds and sometimes removes products in the bag
   - receives the model's coupon decision once they have viewed 2+ products, as the coupon window does
   - checks out (using the coupon if they got one), ends the visit, or leaves it open (the cleanup worker closes those after 30 minutes)
3. **Three behaviour profiles** make the data realistic. Purchases are random draws whose chance rises with engagement:

   | Profile | Share | Product pages | Time per product | Chance to buy |
   | --- | ---: | --- | --- | ---: |
   | Decided buyer | 25% | 5–11 | 40–190 s | 80% |
   | Researcher | 35% | 3–7 | 20–110 s | 22% |
   | Bouncer | 40% | 0–2 | 3–25 s | 3% |

   Returning visits add +8 points. Coupon receivers add `--coupon-effect` (default +15 points). **That effect is an input of the simulation, not a measured result**: the experiment panel will show roughly what you put in.
4. **Live scoring.** In each visit, just before the customer checks out or leaves, the admin account scores the still-active session with the model (`Predict`). The API refuses predictions once a visit's outcome is recorded, so every score is a real forecast, not hindsight. At the end the admin reads the model metrics and coupon-experiment results.
5. **Prints a report** and saves everything to `test/results/simulation_<date>.json`.

## Run it on the VM

```sh
cd scent-intelligence
docker compose up -d --build          # if the stack is not running yet
bash test/run_simulation.sh           # about 1–3 minutes
```

The admin account comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. It must exist; create it once with the command in the main README.

Then open `http://<VM-IP>:8000/admin/`. The tiles, **Purchase model accuracy** donut, **Coupon experiment** table, visitor tables and charts are now filled.

Options:

```sh
bash test/run_simulation.sh --people 80              # more people
bash test/run_simulation.sh --seed 7                 # different random traffic
bash test/run_simulation.sh --coupon-effect 0        # coupons change nothing (A/A check)
bash test/run_simulation.sh --registered-share 0.3   # more guests
bash test/run_simulation.sh --report-only            # just print the current metrics
```

Run it twice and the second run reuses the same accounts, so those people become returning customers.

## Reading the results honestly

- **The model was trained on the UCI dataset**, not on this store, and the simulated behaviour is invented. Treat the accuracy as a check that the pipeline works, not as model quality.
- **Known limitation found by this simulation:** the model was trained on the UCI site, where a buyer views about 29 product pages. Store visits are much shorter, so store values sit outside what the model learned. The previous model's first question was `ExitRates ≤ 0.040` while the store's exit rate is about 0.09, so the active model (`store-session-v2`) drops the two history-based rates. It still under-predicts purchases, especially early in a visit, when coupon decisions are made. Retraining on real store outcomes is the lasting fix.
- With `--coupon-effect 0`, the coupon and control purchase rates should be close; any gap is chance. This is a good check that the experiment panel does not invent effects.

## Remove the simulated data

```sh
bash test/cleanup.sh          # dry run: shows what would be deleted
bash test/cleanup.sh --yes    # delete simulated accounts, sessions, orders, carts; give stock back
```

Simulated data is identified only by the `@sim.scent.test` email domain and the region code `ZZ` on sessions, so real customers are never touched.
