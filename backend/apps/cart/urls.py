from django.urls import path
from .views import CartItemView, CartView

urlpatterns = [path("", CartView.as_view()), path("items/", CartView.as_view()), path("items/<int:item_id>/", CartItemView.as_view())]
