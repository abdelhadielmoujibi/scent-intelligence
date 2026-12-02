import secrets
from django.conf import settings
from django.db import models

def generate_session_token():
    return secrets.token_urlsafe(32)

class ShoppingSession(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="shopping_sessions")
    session_token = models.CharField(max_length=64, unique=True, default=generate_session_token)
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    revenue = models.BooleanField(null=True, blank=True)
    predicted_purchase = models.BooleanField(null=True, blank=True)
    purchase_probability = models.DecimalField(max_digits=5, decimal_places=4, null=True, blank=True)
    model_version = models.CharField(max_length=50, blank=True)
    class Meta: ordering = ("-started_at",)

class SessionEvent(models.Model):
    class EventType(models.TextChoices):
        PAGE_VIEW = "PAGE_VIEW", "Page view"
        PRODUCT_VIEW = "PRODUCT_VIEW", "Product view"
        CATEGORY_VIEW = "CATEGORY_VIEW", "Category view"
        SEARCH = "SEARCH", "Search"
        ADD_TO_CART = "ADD_TO_CART", "Add to cart"
        REMOVE_FROM_CART = "REMOVE_FROM_CART", "Remove from cart"
        CHECKOUT_STARTED = "CHECKOUT_STARTED", "Checkout started"
        PURCHASE_COMPLETED = "PURCHASE_COMPLETED", "Purchase completed"
    session = models.ForeignKey(ShoppingSession, on_delete=models.CASCADE, related_name="events")
    product = models.ForeignKey("catalog.Product", null=True, blank=True, on_delete=models.SET_NULL)
    event_type = models.CharField(max_length=30, choices=EventType.choices)
    page_type = models.CharField(max_length=50, blank=True)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: ordering = ("created_at",)
