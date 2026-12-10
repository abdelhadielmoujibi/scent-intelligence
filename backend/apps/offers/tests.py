from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.cart.models import Cart, CartItem
from apps.catalog.models import Category, Product
from apps.tracking.models import SessionEvent, ShoppingSession

from .models import SessionOffer

READY = {"ready": True, "state": "READY", "detail": "", "missing_features": []}


def browse(session, product_views=2):
    for _ in range(product_views):
        SessionEvent.objects.create(session=session, event_type="PAGE_VIEW", page_type="PRODUCT", page_path="/product/x")
        SessionEvent.objects.create(session=session, event_type="PAGE_DURATION", page_type="PRODUCT",
                                    page_path="/product/x", duration_seconds=30)


@override_settings(OFFER_DEMO_MODE=False, OFFER_MIN_PRODUCT_VIEWS=2, OFFER_PERCENT_OFF=10)
class OfferTestBase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user("cust", "cust@example.com", "x-Strong-Pass-123")
        self.session = ShoppingSession.objects.create(user=self.user, analytics_consent=True, timezone_name="UTC")
        self.client.force_authenticate(self.user)

    def evaluate(self, session=None, token=None):
        session = session or self.session
        return self.client.post(
            f"/api/offers/sessions/{session.pk}/evaluate/",
            HTTP_X_SESSION_TOKEN=session.session_token if token is None else token,
        )


class EvaluateTests(OfferTestBase):
    def test_requires_session_token(self):
        self.assertEqual(self.evaluate(token="wrong").status_code, 403)

    def test_waits_until_visitor_has_browsed_products(self):
        browse(self.session, product_views=1)
        response = self.evaluate()
        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.data["reason"], "NEEDS_MORE_BROWSING")
        self.assertFalse(SessionOffer.objects.exists())

    @mock.patch("apps.offers.services.prediction_readiness", return_value=READY)
    @mock.patch("apps.offers.services.predict", return_value=(1, 0.81, "test-model"))
    def test_predicted_buyer_gets_no_coupon(self, *_):
        browse(self.session)
        response = self.evaluate()
        self.assertEqual(response.data, {"status": "no_offer"})
        self.assertEqual(self.session.offer.arm, SessionOffer.Arm.NOT_TARGETED)

    @override_settings(OFFER_CONTROL_SHARE=0.0, OFFER_PERCENT_OFF=15)
    @mock.patch("apps.offers.services.prediction_readiness", return_value=READY)
    @mock.patch("apps.offers.services.predict", return_value=(0, 0.12, "test-model"))
    def test_hesitant_visitor_gets_coupon_once(self, *_):
        browse(self.session)
        first = self.evaluate()
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data["status"], "offer")
        self.assertEqual(first.data["offer"]["percent_off"], 15)
        self.assertRegex(first.data["offer"]["code"], r"^ABIR-[A-Z2-9]{6}$")
        # Customers never see the model score or their experiment group.
        self.assertNotIn("purchase_probability", str(first.data))
        self.assertNotIn("arm", first.data)
        second = self.evaluate()
        self.assertEqual(second.data["offer"]["code"], first.data["offer"]["code"])
        self.assertEqual(SessionOffer.objects.count(), 1)

    @override_settings(OFFER_CONTROL_SHARE=1.0)
    @mock.patch("apps.offers.services.prediction_readiness", return_value=READY)
    @mock.patch("apps.offers.services.predict", return_value=(0, 0.12, "test-model"))
    def test_control_group_gets_no_coupon(self, *_):
        browse(self.session)
        self.assertEqual(self.evaluate().data, {"status": "no_offer"})
        self.assertEqual(self.session.offer.arm, SessionOffer.Arm.CONTROL)

    @override_settings(OFFER_ENABLED=False)
    def test_can_be_disabled(self):
        self.assertEqual(self.evaluate().data, {"status": "disabled"})

    def test_closed_session_gets_no_new_offer(self):
        browse(self.session)
        self.session.ended_at = timezone.now()
        self.session.save()
        self.assertEqual(self.evaluate().data, {"status": "no_offer"})


@override_settings(OFFER_DEMO_MODE=True, OFFER_PERCENT_OFF=60, OFFER_MIN_PRODUCT_VIEWS=3, OFFER_CONTROL_SHARE=1.0)
class DemoModeTests(OfferTestBase):
    def test_waits_for_three_products(self):
        browse(self.session, product_views=2)
        self.assertEqual(self.evaluate().status_code, 202)

    @mock.patch("apps.offers.services.prediction_readiness", return_value=READY)
    @mock.patch("apps.offers.services.predict", return_value=(1, 0.9, "test-model"))
    def test_always_gives_60_percent_coupon_even_to_predicted_buyer(self, *_):
        browse(self.session, product_views=3)
        response = self.evaluate()
        self.assertEqual(response.data["status"], "offer")
        self.assertEqual(response.data["offer"]["percent_off"], 60)
        offer = self.session.offer
        self.assertEqual(offer.model_version, "test-model+demo")
        self.assertTrue(offer.predicted_purchase)
        self.assertEqual(self.client.get("/api/offers/admin/experiment/").status_code, 403)
        from .services import experiment_summary
        self.assertEqual(experiment_summary()["arms"][0]["visitors"], 0)

    def test_gives_coupon_when_model_lacks_data(self):
        browse(self.session, product_views=3)
        response = self.evaluate()
        self.assertEqual(response.data["status"], "offer")
        self.assertTrue(self.session.offer.model_version.endswith("+demo"))


@override_settings(OFFER_CONTROL_SHARE=0.0)
class RealModelTests(OfferTestBase):
    def test_real_model_decides_on_a_brand_new_store(self):
        # store-session-v2 needs no history from earlier visits: the very first
        # visit of an empty store can be scored.
        self.assertEqual(ShoppingSession.objects.count(), 1)
        browse(self.session, product_views=3)
        response = self.evaluate()
        self.assertEqual(response.status_code, 200, response.data)
        offer = SessionOffer.objects.get(session=self.session)
        self.assertEqual(offer.model_version, "cart-store-session-v2-entropy-d8")
        expected = "offer" if offer.arm == SessionOffer.Arm.TREATMENT else "no_offer"
        self.assertEqual(response.data["status"], expected)


class CheckoutCouponTests(OfferTestBase):
    def setUp(self):
        super().setUp()
        category = Category.objects.create(name="F", slug="f")
        self.product = Product.objects.create(category=category, brand="ABIR", name="Noir", slug="noir",
                                              price="100.00", volume_ml=100, stock=10)
        CartItem.objects.create(cart=Cart.objects.create(user=self.user), product=self.product, quantity=2)
        self.offer = SessionOffer.objects.create(
            session=self.session, arm=SessionOffer.Arm.TREATMENT, purchase_probability=Decimal("0.1"),
            predicted_purchase=False, model_version="test", code="ABIR-TEST22", percent_off=10,
            expires_at=timezone.now() + timedelta(hours=1),
        )

    def checkout(self, code, key="k1"):
        body = {"shipping_name": "A", "shipping_address": "B", "shipping_city": "C", "coupon_code": code}
        return self.client.post("/api/orders/checkout/", body, format="json", HTTP_IDEMPOTENCY_KEY=key)

    def test_coupon_discounts_order_once(self):
        response = self.checkout(" abir-test22 ")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["subtotal"], "200.00")
        self.assertEqual(response.data["discount_amount"], "20.00")
        self.assertEqual(response.data["total"], "180.00")
        self.assertEqual(response.data["coupon_code"], "ABIR-TEST22")
        self.offer.refresh_from_db()
        self.assertIsNotNone(self.offer.redeemed_at)
        # Retrying the same request returns the same order, not a second discount.
        self.assertEqual(self.checkout("ABIR-TEST22").status_code, 200)
        # A new checkout cannot reuse the coupon.
        CartItem.objects.create(cart=self.user.cart, product=self.product, quantity=1)
        reused = self.checkout("ABIR-TEST22", key="k2")
        self.assertEqual(reused.status_code, 400)
        self.assertEqual(reused.data["code"], "COUPON_USED")

    def test_expired_coupon_is_rejected_and_stock_untouched(self):
        self.offer.expires_at = timezone.now() - timedelta(minutes=1)
        self.offer.save()
        response = self.checkout("ABIR-TEST22")
        self.assertEqual(response.data["code"], "COUPON_EXPIRED")
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 10)

    def test_coupon_of_another_customer_is_invalid(self):
        other = User.objects.create_user("other", "other@example.com", "x-Strong-Pass-123")
        self.client.force_authenticate(other)
        CartItem.objects.create(cart=Cart.objects.create(user=other), product=self.product, quantity=1)
        self.assertEqual(self.checkout("ABIR-TEST22").data["code"], "COUPON_INVALID")

    def test_checkout_without_coupon_is_unchanged(self):
        body = {"shipping_name": "A", "shipping_address": "B", "shipping_city": "C"}
        response = self.client.post("/api/orders/checkout/", body, format="json", HTTP_IDEMPOTENCY_KEY="k9")
        self.assertEqual(response.data["total"], "200.00")
        self.assertEqual(response.data["discount_amount"], "0.00")

    def test_validate_endpoint(self):
        ok = self.client.post("/api/offers/coupons/validate/", {"code": "abir-test22"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["percent_off"], 10)
        bad = self.client.post("/api/offers/coupons/validate/", {"code": "NOPE"}, format="json")
        self.assertEqual(bad.data["code"], "COUPON_INVALID")
