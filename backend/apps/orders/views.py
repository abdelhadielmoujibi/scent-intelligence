import hashlib
import json
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.cart.models import Cart
from apps.catalog.models import Product
from apps.offers.services import CouponError, discount_for, find_redeemable, normalize_code
from apps.tracking.models import SessionEvent, ShoppingSession
from .models import Order, OrderItem
from .serializers import CheckoutSerializer, OrderSerializer, OrderStatusSerializer

class CheckoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    @transaction.atomic
    def post(self, request):
        data = CheckoutSerializer(data=request.data); data.is_valid(raise_exception=True)
        values = dict(data.validated_data)
        session_token = values.pop("session_token", None)
        if "coupon_code" in values:
            # " abir-x " and "ABIR-X" are the same coupon, so the same checkout.
            values["coupon_code"] = normalize_code(values["coupon_code"])

        idempotency_key = request.headers.get("Idempotency-Key", "").strip()
        if not idempotency_key or len(idempotency_key) > 64:
            return Response(
                {"detail": "A valid Idempotency-Key header is required.", "code": "INVALID_IDEMPOTENCY_KEY"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        request_fingerprint = hashlib.sha256(
            json.dumps(
                {"checkout": values, "session_token": session_token},
                sort_keys=True,
                separators=(",", ":"),
            ).encode("utf-8")
        ).hexdigest()

        # Serialize checkouts for one account so concurrent requests with the same
        # key cannot both reserve stock or create an order.
        locked_user = get_user_model().objects.select_for_update().get(pk=request.user.pk)
        previous_order = (
            Order.objects.prefetch_related("items")
            .filter(user=locked_user, idempotency_key=idempotency_key)
            .first()
        )
        if previous_order:
            if previous_order.request_fingerprint != request_fingerprint:
                return Response(
                    {"detail": "This Idempotency-Key was already used for a different checkout.", "code": "IDEMPOTENCY_KEY_REUSED"},
                    status=status.HTTP_409_CONFLICT,
                )
            return Response(OrderSerializer(previous_order).data, status=status.HTTP_200_OK)

        shopping_session = None
        if session_token:
            shopping_session = get_object_or_404(
                ShoppingSession,
                session_token=session_token,
                analytics_consent=True,
                consent_withdrawn_at__isnull=True,
            )
            if shopping_session.user_id and shopping_session.user_id != request.user.id:
                return Response({"detail": "This session belongs to another customer."}, status=403)
            if shopping_session.ended_at or shopping_session.revenue is not None:
                # The visit was already closed (for example by the inactivity
                # cleanup worker) and has a recorded outcome. Never block a real
                # order over analytics attribution: place the order without
                # rewriting that session's historical label.
                shopping_session = None
        cart = get_object_or_404(Cart.objects.prefetch_related("items"), user=request.user)
        cart_items = list(cart.items.select_related("product"))
        if not cart_items: return Response({"detail": "Your cart is empty."}, status=status.HTTP_400_BAD_REQUEST)
        locked = {p.id: p for p in Product.objects.select_for_update().filter(id__in=[i.product_id for i in cart_items]).order_by("id")}
        lines = []
        for item in cart_items:
            product = locked.get(item.product_id)
            if not product or not product.is_active: return Response({"detail": "A cart product is no longer available."}, status=400)
            if item.quantity > product.stock: return Response({"detail": f"Insufficient stock for {product.name}.", "available": product.stock}, status=400)
            lines.append((product, item.quantity, product.price * item.quantity, item.custom_note))
        subtotal = sum((line[2] for line in lines), Decimal("0.00"))
        coupon_code = normalize_code(values.pop("coupon_code", ""))
        offer, discount = None, Decimal("0.00")
        if coupon_code:
            try:
                offer = find_redeemable(coupon_code, request.user, lock=True)
            except CouponError as exc:
                return Response({"detail": exc.detail, "code": exc.code}, status=status.HTTP_400_BAD_REQUEST)
            discount = discount_for(subtotal, offer.percent_off)
        order = Order.objects.create(
            user=locked_user,
            subtotal=subtotal,
            discount_amount=discount,
            coupon_code=coupon_code if offer else "",
            total=subtotal - discount,
            idempotency_key=idempotency_key,
            request_fingerprint=request_fingerprint,
            **values,
        )
        if offer:
            offer.redeemed_at = timezone.now()
            offer.redeemed_order = order
            offer.save(update_fields=["redeemed_at", "redeemed_order"])
        for product, quantity, subtotal, custom_note in lines:
            OrderItem.objects.create(order=order, product=product, product_name=product.name, product_brand=product.brand,
                                     custom_note=custom_note, unit_price=product.price, quantity=quantity, subtotal=subtotal)
            product.stock -= quantity; product.save(update_fields=["stock"])
        cart.items.all().delete()
        if shopping_session:
            shopping_session.user = request.user
            shopping_session.revenue = True
            shopping_session.ended_at = timezone.now()
            shopping_session.save(update_fields=["user", "revenue", "ended_at"])
            SessionEvent.objects.create(session=shopping_session, event_type=SessionEvent.EventType.PURCHASE_COMPLETED)
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_queryset(self):
        qs = Order.objects.prefetch_related("items").select_related("user")
        return qs if self.request.user.role == "ADMIN" else qs.filter(user=self.request.user)

class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_queryset(self):
        qs = Order.objects.prefetch_related("items")
        return qs if self.request.user.role == "ADMIN" else qs.filter(user=self.request.user)

class AdminOrderStatusView(generics.UpdateAPIView):
    serializer_class = OrderStatusSerializer
    queryset = Order.objects.all()
    http_method_names = ["patch", "options", "head"]
    def get_permissions(self):
        from rest_framework.permissions import BasePermission
        class IsAdminRole(BasePermission):
            def has_permission(self, request, view):
                return request.user.is_authenticated and request.user.role == "ADMIN"
        return [IsAdminRole()]
    @transaction.atomic
    def perform_update(self, serializer):
        order = Order.objects.select_for_update().get(pk=self.get_object().pk)
        new_status = serializer.validated_data["status"]
        if order.status == Order.Status.CANCELLED and new_status != Order.Status.CANCELLED:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({"status": "Cancelled orders cannot be reopened."})
        if new_status == Order.Status.CANCELLED and order.status != Order.Status.CANCELLED:
            if order.status not in (Order.Status.PENDING, Order.Status.PROCESSING):
                from rest_framework.exceptions import ValidationError
                raise ValidationError({"status": "Only pending or processing orders can be cancelled."})
            for item in order.items.select_related("product"):
                if item.product_id:
                    Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)
        order.status = new_status
        order.save(update_fields=["status", "updated_at"])
        serializer.instance = order
