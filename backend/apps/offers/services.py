"""Model-driven coupon decisions and coupon redemption rules."""

import secrets
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.predictions.inference import predict, prediction_readiness
from apps.tracking.features import build_session_features
from apps.tracking.models import ShoppingSession

from .models import SessionOffer

# No 0/O or 1/I so codes are easy to read and type.
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_random = secrets.SystemRandom()


def offer_settings():
    """Offer settings, clamped to safe ranges."""
    return {
        "enabled": bool(getattr(settings, "OFFER_ENABLED", True)),
        "percent_off": min(90, max(1, int(getattr(settings, "OFFER_PERCENT_OFF", 10)))),
        "control_share": min(1.0, max(0.0, float(getattr(settings, "OFFER_CONTROL_SHARE", 0.2)))),
        "min_product_views": max(0, int(getattr(settings, "OFFER_MIN_PRODUCT_VIEWS", 2))),
        "valid_hours": max(1, int(getattr(settings, "OFFER_VALID_HOURS", 24))),
        "demo_mode": bool(getattr(settings, "OFFER_DEMO_MODE", False)),
    }


class OfferNotReady(Exception):
    """Not enough in-session data yet; the browser should ask again later."""

    def __init__(self, reason, missing=None):
        super().__init__(reason)
        self.reason = reason
        self.missing = list(missing or [])


class CouponError(Exception):
    def __init__(self, code, detail):
        super().__init__(detail)
        self.code = code
        self.detail = detail


def new_coupon_code():
    while True:
        code = "ABIR-" + "".join(_random.choice(CODE_ALPHABET) for _ in range(6))
        if not SessionOffer.objects.filter(code=code).exists():
            return code


def evaluate_session(session):
    """Return the session's offer decision, making it once if possible.

    Raises OfferNotReady while the visit lacks the engagement or model inputs
    needed for a decision. A decision, once stored, never changes.
    """
    cfg = offer_settings()
    with transaction.atomic():
        locked = ShoppingSession.objects.select_for_update().get(pk=session.pk)
        existing = SessionOffer.objects.filter(session=locked).first()
        if existing:
            return existing
        if locked.ended_at:
            raise OfferNotReady("SESSION_CLOSED")

        data = build_session_features(locked)
        features = data["features"]
        if (features.get("ProductRelated") or 0) < cfg["min_product_views"]:
            raise OfferNotReady("NEEDS_MORE_BROWSING")

        # In-session scoring: same inputs and artifact as the completed-session
        # prediction, evaluated on the visit so far.
        readiness = prediction_readiness(features, data["unavailable_features"], session_ended=False)
        if cfg["demo_mode"]:
            # Score the visit if the model can, but always hand out the coupon.
            predicted, probability, version = False, 0.0, "unscored"
            if readiness["ready"]:
                try:
                    predicted, probability, version = predict(features)
                except Exception:
                    pass
            version = f"{version}+demo"[:50]
            arm = SessionOffer.Arm.TREATMENT
        elif not readiness["ready"]:
            raise OfferNotReady(readiness["state"], readiness.get("missing_features"))
        else:
            predicted, probability, version = predict(features)
            if predicted:
                arm = SessionOffer.Arm.NOT_TARGETED
            elif _random.random() < cfg["control_share"]:
                arm = SessionOffer.Arm.CONTROL
            else:
                arm = SessionOffer.Arm.TREATMENT

        offer = SessionOffer(
            session=locked,
            arm=arm,
            purchase_probability=Decimal(str(round(probability, 4))),
            predicted_purchase=bool(predicted),
            model_version=version,
        )
        if arm == SessionOffer.Arm.TREATMENT:
            offer.code = new_coupon_code()
            offer.percent_off = cfg["percent_off"]
            offer.expires_at = timezone.now() + timedelta(hours=cfg["valid_hours"])
        try:
            with transaction.atomic():
                offer.save()
        except IntegrityError:
            # Another request decided first; keep that single decision.
            return SessionOffer.objects.get(session=locked)
        return offer


def public_offer(offer):
    """What the customer may see. Never the arm or the model score."""
    if (
        offer.arm == SessionOffer.Arm.TREATMENT
        and offer.redeemed_at is None
        and offer.expires_at
        and offer.expires_at > timezone.now()
    ):
        return {
            "status": "offer",
            "offer": {
                "code": offer.code,
                "percent_off": offer.percent_off,
                "expires_at": offer.expires_at,
            },
        }
    return {"status": "no_offer"}


def normalize_code(code):
    return (code or "").strip().upper()


def find_redeemable(code, user, lock=False):
    """Return a usable coupon for this customer or raise CouponError."""
    code = normalize_code(code)
    queryset = SessionOffer.objects.select_related("session")
    if lock:
        queryset = queryset.select_for_update(of=("self",))
    offer = queryset.filter(code=code, arm=SessionOffer.Arm.TREATMENT).first() if code else None
    owner_id = offer.session.user_id if offer else None
    if offer is None or (owner_id and owner_id != user.id):
        raise CouponError("COUPON_INVALID", "This coupon code is not valid.")
    if offer.redeemed_at:
        raise CouponError("COUPON_USED", "This coupon has already been used.")
    if not offer.expires_at or offer.expires_at <= timezone.now():
        raise CouponError("COUPON_EXPIRED", "This coupon has expired.")
    return offer


def experiment_summary():
    """Coupon experiment: purchase rate with vs. without a coupon.

    Only visitors the model predicted would NOT buy are compared; they were
    randomly split between a coupon (treatment) and no coupon (control).
    Rates use finished sessions with a known outcome only.
    """
    cfg = offer_settings()
    # Demo-mode coupons were not randomized, so they are not experiment data.
    offers = SessionOffer.objects.exclude(model_version__endswith="+demo")
    arms = []
    for arm, label in ((SessionOffer.Arm.TREATMENT, "Coupon shown"), (SessionOffer.Arm.CONTROL, "No coupon (control)")):
        group = offers.filter(arm=arm)
        finished = group.filter(session__revenue__isnull=False)
        n = finished.count()
        bought = finished.filter(session__revenue=True).count()
        arms.append({
            "arm": arm,
            "label": label,
            "visitors": group.count(),
            "finished": n,
            "purchases": bought,
            "rate": round(bought / n * 100, 1) if n else None,
            "redeemed": group.filter(redeemed_at__isnull=False).count() if arm == SessionOffer.Arm.TREATMENT else None,
        })
    treatment, control = arms
    uplift = (
        round(treatment["rate"] - control["rate"], 1)
        if treatment["rate"] is not None and control["rate"] is not None else None
    )
    return {
        "enabled": cfg["enabled"],
        "percent_off": cfg["percent_off"],
        "control_share_percent": round(cfg["control_share"] * 100),
        "arms": arms,
        "uplift_points": uplift,
        "not_targeted": offers.filter(arm=SessionOffer.Arm.NOT_TARGETED).count(),
        "small_sample": min(treatment["finished"], control["finished"]) < 100,
    }


def discount_for(subtotal, percent_off):
    return (Decimal(subtotal) * Decimal(percent_off) / Decimal(100)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
