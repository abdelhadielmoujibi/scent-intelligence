import secrets
from django.conf import settings
from django.db import models

def generate_session_token():
    return secrets.token_urlsafe(32)

class ShoppingSession(models.Model):
    class DeliveryErrorCode(models.TextChoices):
        NETWORK = "NETWORK", "Network failure"
        HTTP_4XX = "HTTP_4XX", "Client error response"
        HTTP_5XX = "HTTP_5XX", "Server error response"

    class VisitorType(models.TextChoices):
        NEW = "New_Visitor", "New visitor"
        RETURNING = "Returning_Visitor", "Returning visitor"
        OTHER = "Other", "Other"
    class TrafficType(models.TextChoices):
        DIRECT = "direct", "Direct"
        ORGANIC_SEARCH = "organic_search", "Organic search"
        PAID_SEARCH = "paid_search", "Paid search"
        SOCIAL = "social", "Social"
        EMAIL = "email", "Email"
        REFERRAL = "referral", "Referral"
        CAMPAIGN = "campaign", "Campaign"
        OTHER = "other", "Other"
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="shopping_sessions")
    session_token = models.CharField(max_length=64, unique=True, default=generate_session_token)
    visitor_id_hash = models.CharField(max_length=64, blank=True, db_index=True)
    visitor_type = models.CharField(max_length=20, choices=VisitorType.choices, default=VisitorType.OTHER)
    operating_system = models.CharField(max_length=32, blank=True)
    browser = models.CharField(max_length=32, blank=True)
    region = models.CharField(max_length=2, blank=True)
    traffic_type = models.CharField(max_length=24, choices=TrafficType.choices, default=TrafficType.OTHER)
    timezone_name = models.CharField(max_length=64, default="UTC")
    analytics_consent = models.BooleanField(default=False)
    consent_withdrawn_at = models.DateTimeField(null=True, blank=True)
    telemetry_delivery_errors = models.PositiveIntegerField(default=0)
    last_telemetry_error_code = models.CharField(max_length=12, choices=DeliveryErrorCode.choices, blank=True)
    last_telemetry_error_at = models.DateTimeField(null=True, blank=True)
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
        PAGE_DURATION = "PAGE_DURATION", "Page duration"
        PRODUCT_VIEW = "PRODUCT_VIEW", "Product view"
        CATEGORY_VIEW = "CATEGORY_VIEW", "Category view"
        SEARCH = "SEARCH", "Search"
        ADD_TO_CART = "ADD_TO_CART", "Add to cart"
        REMOVE_FROM_CART = "REMOVE_FROM_CART", "Remove from cart"
        CHECKOUT_STARTED = "CHECKOUT_STARTED", "Checkout started"
        PURCHASE_COMPLETED = "PURCHASE_COMPLETED", "Purchase completed"
    class PageType(models.TextChoices):
        HOME = "HOME", "Home"
        SEARCH = "SEARCH", "Search"
        ADMINISTRATIVE = "ADMINISTRATIVE", "Administrative"
        INFORMATIONAL = "INFORMATIONAL", "Informational"
        PRODUCT = "PRODUCT", "Product"
        CATEGORY = "CATEGORY", "Category"
        CART = "CART", "Cart"
        CHECKOUT = "CHECKOUT", "Checkout"
        ACCOUNT = "ACCOUNT", "Account"
        OTHER = "OTHER", "Other"
    session = models.ForeignKey(ShoppingSession, on_delete=models.CASCADE, related_name="events")
    product = models.ForeignKey("catalog.Product", null=True, blank=True, on_delete=models.SET_NULL)
    event_type = models.CharField(max_length=30, choices=EventType.choices)
    page_type = models.CharField(max_length=20, choices=PageType.choices, blank=True)
    page_path = models.CharField(max_length=255, blank=True)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: ordering = ("created_at",)
