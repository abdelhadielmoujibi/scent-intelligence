from decimal import Decimal
from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.cart.models import Cart
from apps.catalog.models import Product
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
        shopping_session = None
        if session_token:
            shopping_session = get_object_or_404(ShoppingSession, session_token=session_token)
            if shopping_session.user_id and shopping_session.user_id != request.user.id:
                return Response({"detail": "This session belongs to another customer."}, status=403)
            if shopping_session.ended_at or shopping_session.revenue is True:
                return Response({"detail": "This shopping session is already closed."}, status=400)
        cart = get_object_or_404(Cart.objects.prefetch_related("items"), user=request.user)
        cart_items = list(cart.items.select_related("product"))
        if not cart_items: return Response({"detail": "Your cart is empty."}, status=status.HTTP_400_BAD_REQUEST)
        locked = {p.id: p for p in Product.objects.select_for_update().filter(id__in=[i.product_id for i in cart_items]).order_by("id")}
        lines = []
        for item in cart_items:
            product = locked.get(item.product_id)
            if not product or not product.is_active: return Response({"detail": "A cart product is no longer available."}, status=400)
            if item.quantity > product.stock: return Response({"detail": f"Insufficient stock for {product.name}.", "available": product.stock}, status=400)
            lines.append((product, item.quantity, product.price * item.quantity))
        total = sum((line[2] for line in lines), Decimal("0.00"))
        order = Order.objects.create(user=request.user, total=total, **values)
        for product, quantity, subtotal in lines:
            OrderItem.objects.create(order=order, product=product, product_name=product.name, product_brand=product.brand,
                                     unit_price=product.price, quantity=quantity, subtotal=subtotal)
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
