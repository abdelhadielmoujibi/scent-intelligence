from django.urls import path
from .views import AdminOrderStatusView, CheckoutView, OrderDetailView, OrderListView

urlpatterns = [path("checkout/", CheckoutView.as_view()), path("", OrderListView.as_view()), path("admin/<int:pk>/status/", AdminOrderStatusView.as_view()), path("<int:pk>/", OrderDetailView.as_view())]
