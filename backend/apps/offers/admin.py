from django.contrib import admin

from .models import SessionOffer


@admin.register(SessionOffer)
class SessionOfferAdmin(admin.ModelAdmin):
    list_display = ("session", "arm", "purchase_probability", "code", "percent_off", "expires_at", "redeemed_at", "created_at")
    list_filter = ("arm", "redeemed_at", "created_at")
    search_fields = ("code",)
    readonly_fields = (
        "session", "arm", "purchase_probability", "predicted_purchase", "model_version",
        "code", "percent_off", "expires_at", "redeemed_at", "redeemed_order", "created_at",
    )
    list_select_related = ("session",)
