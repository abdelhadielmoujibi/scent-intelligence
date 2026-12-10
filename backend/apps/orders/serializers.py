from rest_framework import serializers
from .models import Order, OrderItem

class OrderItemSerializer(serializers.ModelSerializer):
    class Meta: model = OrderItem; fields = ("id", "product", "product_name", "product_brand", "custom_note", "unit_price", "quantity", "subtotal")

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    class Meta: model = Order; fields = ("id", "status", "subtotal", "discount_amount", "coupon_code", "total", "shipping_name", "shipping_phone", "shipping_address", "shipping_city", "shipping_postal_code", "gift_wrap", "gift_message", "items", "created_at")

class CheckoutSerializer(serializers.Serializer):
    session_token = serializers.CharField(max_length=64, required=False, write_only=True)
    shipping_name = serializers.CharField(max_length=200)
    shipping_phone = serializers.CharField(max_length=40, required=False, allow_blank=True)
    shipping_address = serializers.CharField()
    shipping_city = serializers.CharField(max_length=100)
    shipping_postal_code = serializers.CharField(max_length=30, required=False, allow_blank=True)
    gift_wrap = serializers.BooleanField(required=False, default=False)
    gift_message = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    # No default: omitting it keeps the idempotency fingerprint of coupon-free
    # checkouts unchanged.
    coupon_code = serializers.CharField(max_length=20, required=False, allow_blank=True)

class OrderStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = ("status",)
