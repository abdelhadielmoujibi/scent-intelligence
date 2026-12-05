from rest_framework import serializers
from .models import Cart, CartItem

class CartItemSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="product.name", read_only=True)
    brand = serializers.CharField(source="product.brand", read_only=True)
    price = serializers.DecimalField(source="product.price", max_digits=10, decimal_places=2, read_only=True)
    class Meta: model = CartItem; fields = ("id", "product", "name", "brand", "price", "quantity", "custom_note")

class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total = serializers.SerializerMethodField()
    class Meta: model = Cart; fields = ("id", "items", "total", "updated_at")
    def get_total(self, cart):
        return sum((item.product.price * item.quantity for item in cart.items.select_related("product")), start=0)

class AddCartItemSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, default=1)
    custom_note = serializers.CharField(max_length=120, allow_blank=True, required=False, trim_whitespace=True)

class UpdateCartItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)
