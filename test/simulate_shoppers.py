#!/usr/bin/env python3
"""Simulate shoppers against the running Scent Intelligence API, then measure the model.

Everything goes through the real HTTP API, exactly like the storefront:
sign-up / login, analytics consent, page views and durations, search, bag,
model-driven coupon decisions, checkout (with coupons) and session end.
During each visit, before the customer checks out or leaves, an admin scores
the active session with the model (the API refuses hindsight predictions once
the outcome is known). Afterwards the script prints the model metrics and the
coupon experiment results.

Only the Python 3 standard library is used. Simulated data is tagged so
`test/cleanup.sh` can remove it:
  * accounts:  sim-NNN@sim.scent.test
  * sessions:  region "ZZ" (ISO private-use code)

Usage (on the VM, stack running):
    python3 test/simulate_shoppers.py                       # 50 people
    python3 test/simulate_shoppers.py --people 80 --seed 7
    python3 test/simulate_shoppers.py --report-only         # just print current metrics
"""

import argparse
import json
import os
import random
import sys
import time
import uuid
from datetime import datetime
from pathlib import Path
from urllib import error as urlerror
from urllib import request as urlrequest

SIM_DOMAIN = "sim.scent.test"
SIM_REGION = "ZZ"
ROOT = Path(__file__).resolve().parents[1]

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
]
TIMEZONES = ["Africa/Casablanca", "Europe/Paris", "Europe/London", "America/New_York"]
TRAFFIC = ["direct", "organic_search", "social", "email", "referral", "paid_search"]

# Behaviour profiles. Engagement (product views, time on page, bag use) and
# purchase likelihood rise together, as they do in real shops, so the model
# has a real signal to find. Purchases are still random draws, not rules.
PERSONAS = {
    "decided": {"share": 0.25, "products": (5, 11), "dwell": (40, 190), "home_dwell": (8, 40),
                "cart": 0.95, "buy": 0.80, "search": 0.6, "filters": (0, 2)},
    "researcher": {"share": 0.35, "products": (3, 7), "dwell": (20, 110), "home_dwell": (10, 60),
                   "cart": 0.55, "buy": 0.22, "search": 0.7, "filters": (1, 3)},
    "bouncer": {"share": 0.40, "products": (0, 2), "dwell": (3, 25), "home_dwell": (2, 15),
                "cart": 0.08, "buy": 0.03, "search": 0.2, "filters": (0, 1)},
}


# --------------------------------------------------------------------------
# HTTP helpers
# --------------------------------------------------------------------------
class Api:
    def __init__(self, base_url, timeout=30):
        self.base = base_url.rstrip("/")
        self.timeout = timeout
        self.requests = 0

    def call(self, method, path, body=None, headers=None):
        """Return (status, json_body). Never raises for HTTP errors."""
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urlrequest.Request(self.base + path, data=data, method=method)
        req.add_header("Accept", "application/json")
        if data is not None:
            req.add_header("Content-Type", "application/json")
        for key, value in (headers or {}).items():
            req.add_header(key, value)
        self.requests += 1
        try:
            with urlrequest.urlopen(req, timeout=self.timeout) as resp:
                raw = resp.read()
                return resp.status, (json.loads(raw) if raw else {})
        except urlerror.HTTPError as exc:
            raw = exc.read()
            try:
                return exc.code, json.loads(raw) if raw else {}
            except ValueError:
                return exc.code, {"detail": raw[:200].decode("utf-8", "replace")}


class Account:
    """A logged-in customer (or admin) with automatic token refresh."""

    def __init__(self, api, email, password):
        self.api, self.email, self.password = api, email, password
        self.access = self.refresh = None
        self.user = None

    def signup_or_login(self, first_name="Sim", last_name="Shopper"):
        status, data = self.api.call("POST", "/api/auth/signup/", {
            "email": self.email, "password": self.password,
            "first_name": first_name, "last_name": last_name,
        })
        if status == 201:
            self._take(data)
            return "signed_up"
        self.login()
        return "logged_in"

    def login(self):
        status, data = self.api.call("POST", "/api/auth/login/", {"email": self.email, "password": self.password})
        if status != 200:
            raise RuntimeError(f"Login failed for {self.email}: {status} {data}")
        self._take(data)

    def _take(self, data):
        self.access, self.refresh, self.user = data["access"], data.get("refresh"), data.get("user")

    def call(self, method, path, body=None, headers=None):
        """Authenticated call; refreshes the 5-minute access token once on 401."""
        for attempt in range(2):
            hdrs = dict(headers or {})
            hdrs["Authorization"] = f"Bearer {self.access}"
            status, data = self.api.call(method, path, body, hdrs)
            if status != 401 or attempt == 1:
                return status, data
            ok, new = self.api.call("POST", "/api/auth/token/refresh/", {"refresh": self.refresh})
            if ok == 200 and new.get("access"):
                self.access = new["access"]
                self.refresh = new.get("refresh", self.refresh)
            else:
                self.login()
        return status, data


# --------------------------------------------------------------------------
# A simulated person and one visit
# --------------------------------------------------------------------------
class Person:
    def __init__(self, index, kind, persona, rng, password):
        self.index, self.kind, self.persona = index, kind, persona
        self.visitor_id = str(uuid.UUID(int=rng.getrandbits(128)))
        self.user_agent = rng.choice(USER_AGENTS)
        self.timezone = rng.choice(TIMEZONES)
        self.email = f"sim-{index:03d}@{SIM_DOMAIN}"
        self.password = password
        self.account = None

    @property
    def label(self):
        return f"#{self.index:03d} {self.kind:<10} {self.persona:<10}"


class Visit:
    """One shopping session, driven like the storefront drives it."""

    def __init__(self, sim, person, number):
        self.sim, self.api, self.rng = sim, sim.api, sim.rng
        self.person, self.number = person, number
        self.account = person.account
        self.session_id = self.token = None
        self.current_page = None
        self.product_views = 0
        self.offer_state = "not_asked"   # not_asked | pending | offer | no_offer
        self.coupon = None
        self.bag = []                    # (product, quantity)
        self.prediction = None           # live model score, made before the outcome

    # -- low-level helpers --------------------------------------------------
    def _headers(self):
        return {"User-Agent": self.person.user_agent}

    def _call(self, method, path, body=None, headers=None):
        hdrs = {**self._headers(), **(headers or {})}
        if self.account:
            return self.account.call(method, path, body, hdrs)
        return self.api.call(method, path, body, hdrs)

    def start(self, traffic=None):
        status, data = self._call("POST", "/api/tracking/sessions/", {
            "analytics_consent": True,
            "visitor_id": self.person.visitor_id,
            "timezone_name": self.person.timezone,
            "traffic_type": traffic or self.rng.choice(TRAFFIC),
            "region": SIM_REGION,
        })
        if status != 201:
            raise RuntimeError(f"Could not start a session: {status} {data}")
        self.session_id, self.token = data["id"], data["session_token"]
        self.sim.stats["sessions"] += 1
        return data

    def event(self, event_type, page_type, path, product=None, duration=None):
        body = {"session_token": self.token, "event_type": event_type, "page_type": page_type, "page_path": path}
        if product:
            body["product"] = product["id"]
        if duration is not None:
            body["duration_seconds"] = int(duration)
        status, data = self._call("POST", "/api/tracking/events/", body)
        if status != 201:
            self.sim.stats["event_errors"] += 1
            self.sim.log(f"   event {event_type} rejected: {status} {data}")

    def leave_page(self):
        if self.current_page:
            page_type, path, product, dwell = self.current_page
            self.event("PAGE_DURATION", page_type, path, product, duration=dwell)
            self.current_page = None

    def view(self, page_type, path, dwell, product=None):
        """PAGE_VIEW on arrival; PAGE_DURATION is sent when leaving the page."""
        self.leave_page()
        self.event("PAGE_VIEW", page_type, path, product)
        self.current_page = (page_type, path, product, max(1, int(dwell)))
        if page_type in ("PRODUCT", "CATEGORY"):
            self.product_views += 1
            self.ask_for_offer()

    def ask_for_offer(self):
        """What OfferContext does: ask until the server makes its one decision."""
        if self.offer_state in ("offer", "no_offer") or self.product_views < 2:
            return
        status, data = self._call("POST", f"/api/offers/sessions/{self.session_id}/evaluate/",
                                  headers={"X-Session-Token": self.token})
        if status == 202:
            self.offer_state = "pending"
            return
        if status == 200 and data.get("status") == "offer":
            self.offer_state, self.coupon = "offer", data["offer"]["code"]
            self.sim.stats["coupons_shown"] += 1
        elif status == 200:
            self.offer_state = "no_offer"
            self.sim.stats["no_offer_decisions"] += 1

    def end(self):
        self.leave_page()
        status, _ = self._call("POST", f"/api/tracking/sessions/{self.session_id}/end/", {"session_token": self.token})
        if status != 200:
            self.sim.stats["event_errors"] += 1

    # -- the visit ------------------------------------------------------------
    def run(self):
        p = PERSONAS[self.person.persona]
        rng = self.rng
        self.start()

        # Landing page: usually home, sometimes straight onto a product (ads, links).
        if rng.random() < 0.7:
            self.view("HOME", "/", rng.randint(*p["home_dwell"]))
        else:
            first = self.sim.pick_product()
            self.view("PRODUCT", f"/product/{first['slug']}", rng.randint(*p["dwell"]), first)

        for _ in range(rng.randint(*p["filters"])):
            self.event("CATEGORY_VIEW", "CATEGORY", "/category")
        if rng.random() < p["search"]:
            self.event("SEARCH", "SEARCH", "/search")
        if rng.random() < 0.3:
            self.view("CATEGORY", "/gift-finder", rng.randint(10, 70))

        viewed = []
        for _ in range(rng.randint(*p["products"])):
            product = self.sim.pick_product()
            viewed.append(product)
            self.view("PRODUCT", f"/product/{product['slug']}", rng.randint(*p["dwell"]), product)
            if rng.random() < 0.25:
                self.view("HOME", "/", rng.randint(3, 20))

        if self.account and rng.random() < 0.15:
            self.view("ACCOUNT", "/account", rng.randint(5, 40))

        # Bag
        if viewed and rng.random() < p["cart"]:
            for product in rng.sample(viewed, k=min(len(viewed), rng.choice([1, 1, 2]))):
                self.bag.append((product, rng.choice([1, 1, 1, 2])))
                self.event("ADD_TO_CART", "CART", "/cart", product)
            if len(self.bag) > 1 and rng.random() < 0.2:
                removed, _ = self.bag.pop()
                self.event("REMOVE_FROM_CART", "CART", "/cart", removed)

        # The admin scores the visit now, while it is still active: the API
        # refuses predictions once the outcome is recorded (no hindsight).
        self.leave_page()
        self.sim.live_predict(self)

        # Purchase decision: engagement-driven, more likely for returning
        # visitors, and nudged by the coupon only by the configured effect.
        chance = p["buy"] + (0.08 if self.number > 1 else 0.0)
        if self.coupon:
            chance += self.sim.coupon_effect
        if self.bag and rng.random() < min(chance, 0.97):
            self.purchase()
        else:
            if rng.random() < 0.9:
                self.end()
            else:
                self.leave_page()
                self.sim.stats["abandoned_open"] += 1   # the cleanup worker closes these after 30 min
            self.sim.record(self, purchased=False)

    def purchase(self):
        rng = self.rng
        if not self.account:
            # Guest checkout requires an account. Signing up keeps the same
            # visit, so this browsing session gets the purchase outcome.
            self.person.account = self.account = Account(self.api, self.person.email, self.person.password)
            self.account.signup_or_login()
            self.person.kind = "converted"
            self.sim.stats["guests_converted"] += 1
            self.view("ACCOUNT", "/sign-up", rng.randint(20, 90))

        # Put the bag on the server (the account bag) and check out.
        for product, quantity in self.bag:
            self.account.call("POST", "/api/cart/items/", {"product_id": product["id"], "quantity": quantity})
        self.view("CHECKOUT", "/checkout", rng.randint(40, 180))
        self.event("CHECKOUT_STARTED", "CHECKOUT", "/checkout")
        self.leave_page()

        body = {"session_token": self.token, "shipping_name": f"Sim Shopper {self.person.index}",
                "shipping_address": f"{self.person.index} Boulevard d'Anfa", "shipping_city": "Casablanca",
                "shipping_postal_code": "20000", "gift_wrap": rng.random() < 0.4}
        if self.coupon:
            body["coupon_code"] = self.coupon
        for attempt in range(3):
            status, data = self.account.call("POST", "/api/orders/checkout/", body,
                                             {"Idempotency-Key": str(uuid.uuid4())})
            if status in (200, 201):
                self.sim.stats["orders"] += 1
                if data.get("coupon_code"):
                    self.sim.stats["coupons_used"] += 1
                self.sim.stats["revenue"] += float(data.get("total", 0))
                self.sim.record(self, purchased=True)
                return
            if "Insufficient stock" in str(data.get("detail", "")) or "no longer available" in str(data.get("detail", "")):
                # Swap the bag for in-stock products and retry.
                self.sim.refresh_catalog()
                self._empty_server_cart()
                for _ in range(len(self.bag) or 1):
                    product = self.sim.pick_product()
                    self.account.call("POST", "/api/cart/items/", {"product_id": product["id"], "quantity": 1})
                continue
            if str(data.get("code", "")).startswith("COUPON_"):
                body.pop("coupon_code", None)
                continue
            break
        self.sim.stats["checkout_failures"] += 1
        self.sim.log(f"   checkout failed: {status} {data}")
        self.end()
        self.sim.record(self, purchased=False, note="checkout failed")

    def _empty_server_cart(self):
        status, cart = self.account.call("GET", "/api/cart/")
        for item in (cart.get("items") or []) if status == 200 else []:
            self.account.call("DELETE", f"/api/cart/items/{item['id']}/")


# --------------------------------------------------------------------------
# The simulation
# --------------------------------------------------------------------------
class Simulation:
    def __init__(self, args):
        self.args = args
        self.api = Api(args.base_url)
        self.rng = random.Random(args.seed)
        self.coupon_effect = args.coupon_effect
        self.catalog = []
        self.visits = []
        self.admin = None
        self.scoring = {}
        self.stats = {k: 0 for k in (
            "people", "sessions", "orders", "coupons_shown", "coupons_used", "no_offer_decisions",
            "guests_converted", "abandoned_open", "event_errors", "checkout_failures")}
        self.stats["revenue"] = 0.0

    def log(self, message):
        if not self.args.quiet:
            print(message, flush=True)

    def login_admin(self):
        self.admin = Account(self.api, self.args.admin_email, self.args.admin_password)
        self.admin.login()
        if (self.admin.user or {}).get("role") != "ADMIN":
            raise RuntimeError(f"{self.args.admin_email} is not an ADMIN account.")

    def live_predict(self, visit):
        status, data = self.admin.call("POST", f"/api/predictions/sessions/{visit.session_id}/predict/")
        key = "scored" if status == 200 else data.get("code") or f"HTTP_{status}"
        self.scoring[key] = self.scoring.get(key, 0) + 1
        if status == 200:
            visit.prediction = {"buy": data["predicted_purchase"], "probability": data["purchase_probability"]}

    def refresh_catalog(self):
        status, data = self.api.call("GET", "/api/products/")
        rows = data if isinstance(data, list) else data.get("results", []) if isinstance(data, dict) else []
        self.catalog = [row for row in rows if row.get("stock", 0) > 0]
        if status != 200 or not self.catalog:
            raise RuntimeError("No products in stock. Seed the catalog (it is added automatically on first start).")

    def pick_product(self):
        # Popular items get more views (simple long-tail).
        weights = [1.0 / (i + 1) ** 0.6 for i in range(len(self.catalog))]
        return self.rng.choices(self.catalog, weights=weights, k=1)[0]

    def record(self, visit, purchased, note=""):
        self.visits.append({
            "person": visit.person.index, "kind": visit.person.kind, "persona": visit.person.persona,
            "visit": visit.number, "session_id": visit.session_id, "product_views": visit.product_views,
            "coupon": visit.coupon, "offer_state": visit.offer_state, "prediction": visit.prediction,
            "purchased": purchased, "note": note,
        })
        self.log(f"{visit.person.label} visit {visit.number}  session {visit.session_id:>5}  "
                 f"products {visit.product_views:>2}  offer {visit.offer_state:<9} "
                 f"model {'-' if not visit.prediction else ('buy' if visit.prediction['buy'] else 'no ')}  "
                 f"{'BOUGHT' if purchased else ''} {note}")

    # -- phase 1: shoppers ----------------------------------------------------
    def run_shoppers(self):
        self.refresh_catalog()
        self.login_admin()
        people = []
        names = list(PERSONAS)
        shares = [PERSONAS[n]["share"] for n in names]
        n_registered = round(self.args.people * self.args.registered_share)
        for i in range(1, self.args.people + 1):
            kind = "registered" if i <= n_registered else "guest"
            people.append(Person(i, kind, self.rng.choices(names, weights=shares, k=1)[0], self.rng, self.args.password))
        self.stats["people"] = len(people)

        # Registered customers sign up / log in first (re-runs reuse accounts).
        for person in people:
            if person.kind == "registered":
                person.account = Account(self.api, person.email, person.password)
                person.account.signup_or_login()

        # Interleave visits over "time": every person makes 1-4 visits, and
        # visits from different people alternate, like real traffic.
        queue = []
        for person in people:
            for number in range(1, self.rng.choice([1, 1, 2, 2, 3, 4]) + 1):
                queue.append((person, number))
        self.rng.shuffle(queue)
        queue.sort(key=lambda item: item[1])   # a person's 2nd visit comes after first visits
        self.log(f"\n== Phase 1: {len(people)} people, {len(queue)} visits ==")
        for person, number in queue:
            try:
                Visit(self, person, number).run()
            except RuntimeError as exc:
                self.stats["event_errors"] += 1
                self.log(f"{person.label} visit {number} failed: {exc}")

    # -- phase 2: admin reads the results -------------------------------------
    def read_results(self):
        if not self.admin:
            self.login_admin()
        self.log("\n== Phase 2: admin reads the model metrics and coupon experiment ==")
        status, metrics = self.admin.call("GET", "/api/predictions/admin/model-metrics/")
        if status != 200:
            raise RuntimeError(f"Model metrics failed: {status} {metrics}")
        _, experiment = self.admin.call("GET", "/api/offers/admin/experiment/")
        return metrics, experiment

    def report(self, metrics, experiment, started):
        pct = lambda v: "—" if v is None else f"{v * 100:.1f}%"
        cm = metrics.get("confusion_matrix") or {}
        model = metrics.get("model") or {}
        lines = [
            "",
            "=" * 72,
            "SIMULATION REPORT  (synthetic shoppers — not real customer data)",
            "=" * 72,
            f"People simulated        : {self.stats['people']}  (guests converted at checkout: {self.stats['guests_converted']})",
            f"Sessions created        : {self.stats['sessions']}   left open (closed by worker later): {self.stats['abandoned_open']}",
            f"Orders placed           : {self.stats['orders']}   revenue: ${self.stats['revenue']:.2f}",
            f"Coupons shown / used    : {self.stats['coupons_shown']} / {self.stats['coupons_used']}"
            f"   (assumed coupon effect: +{self.coupon_effect * 100:.0f} pts purchase chance)",
            f"API requests            : {self.api.requests}   rejected events: {self.stats['event_errors']}"
            f"   failed checkouts: {self.stats['checkout_failures']}",
            "",
            f"MODEL  {model.get('version') or 'unavailable'}",
            f"Live scores this run (made before each outcome): {self.scoring or 'none'}",
            f"Evaluated in the store (prediction + outcome, all sessions): {metrics.get('sessions_with_prediction_and_outcome')}",
            f"Accuracy  {pct(metrics.get('accuracy'))}   Precision {pct(metrics.get('precision'))}   "
            f"Recall {pct(metrics.get('recall'))}   F1 {pct(metrics.get('f1'))}",
            f"Confusion: TN {cm.get('true_negative', 0)}  FP {cm.get('false_positive', 0)}  "
            f"FN {cm.get('false_negative', 0)}  TP {cm.get('true_positive', 0)}",
            "",
            "COUPON EXPERIMENT (all sessions)",
        ]
        for arm in experiment.get("arms", []):
            rate = "—" if arm.get("rate") is None else f"{arm['rate']}%"
            lines.append(f"  {arm['label']:<22} visitors {arm['visitors']:>4}  finished {arm['finished']:>4}  "
                         f"purchases {arm['purchases']:>4}  rate {rate}")
        uplift = experiment.get("uplift_points")
        lines += [
            f"  Coupon effect measured : {'—' if uplift is None else f'{uplift:+.1f} percentage points'}"
            f"   predicted buyers (no coupon): {experiment.get('not_targeted')}",
            "",
            f"Open the dashboard: {self.args.base_url.rstrip('/')}/admin/   (finished in {time.time() - started:.0f}s)",
            "=" * 72,
        ]
        print("\n".join(lines))

        out_dir = Path(__file__).resolve().parent / "results"
        out_dir.mkdir(exist_ok=True)
        out = out_dir / f"simulation_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        out.write_text(json.dumps({
            "settings": {k: v for k, v in vars(self.args).items() if "password" not in k},
            "stats": self.stats, "visits": self.visits, "scoring": self.scoring,
            "model_metrics": metrics, "coupon_experiment": experiment,
        }, indent=2, default=str), encoding="utf-8")
        print(f"Full results saved to {out}")


def load_env_file(path):
    values = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def main():
    env = {**load_env_file(ROOT / ".env"), **os.environ}
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default=env.get("SIM_BASE_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--people", type=int, default=50)
    parser.add_argument("--registered-share", type=float, default=0.6, help="share who log in (rest are guests)")
    parser.add_argument("--coupon-effect", type=float, default=0.15,
                        help="ASSUMED extra purchase chance for coupon receivers (simulation input, not a result)")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--password", default=env.get("SIM_PASSWORD", "Sim-Shopper-2026!x"))
    parser.add_argument("--admin-email", default=env.get("ADMIN_EMAIL"))
    parser.add_argument("--admin-password", default=env.get("ADMIN_PASSWORD"))
    parser.add_argument("--report-only", action="store_true", help="skip shoppers; only print the current metrics")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()
    if not args.admin_email or not args.admin_password:
        parser.error("Admin credentials missing: set ADMIN_EMAIL / ADMIN_PASSWORD in .env or pass --admin-email/--admin-password.")

    sim = Simulation(args)
    status, _ = sim.api.call("GET", "/health/")
    if status != 200:
        sys.exit(f"API not healthy at {args.base_url} (status {status}). Is `docker compose up` running?")

    started = time.time()
    try:
        if not args.report_only:
            sim.run_shoppers()
        metrics, experiment = sim.read_results()
    except RuntimeError as exc:
        sys.exit(f"ERROR: {exc}")
    sim.report(metrics, experiment, started)


if __name__ == "__main__":
    main()
