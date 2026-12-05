from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.catalog.models import Product
from .models import Cart, CartItem
from .serializers import AddCartItemSerializer, CartSerializer, UpdateCartItemSerializer

class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get_cart(self, user): return Cart.objects.get_or_create(user=user)[0]
    def get(self, request): return Response(CartSerializer(self.get_cart(request.user)).data)
    def post(self, request):
        data = AddCartItemSerializer(data=request.data); data.is_valid(raise_exception=True)
        product = get_object_or_404(Product, pk=data.validated_data["product_id"], is_active=True)
        quantity = data.validated_data["quantity"]
        custom_note = data.validated_data.get("custom_note", "")
        cart = self.get_cart(request.user)
        item, created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            custom_note=custom_note,
            defaults={"quantity": quantity},
        )
        if not created: item.quantity += quantity; item.save(update_fields=["quantity"])
        return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED)

class CartItemView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get_item(self, request, item_id): return get_object_or_404(CartItem, pk=item_id, cart__user=request.user)
    def patch(self, request, item_id):
        item = self.get_item(request, item_id); data = UpdateCartItemSerializer(data=request.data); data.is_valid(raise_exception=True)
        item.quantity = data.validated_data["quantity"]; item.save(update_fields=["quantity"])
        return Response(CartSerializer(item.cart).data)
    def delete(self, request, item_id):
        item = self.get_item(request, item_id); cart = item.cart; item.delete()
        return Response(CartSerializer(cart).data)
