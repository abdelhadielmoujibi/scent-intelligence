from django.contrib import admin
from .models import SessionEvent, ShoppingSession


@admin.register(ShoppingSession)
class ShoppingSessionAdmin(admin.ModelAdmin):
    list_display = ("id", "visitor", "started_at", "ended_at", "purchase_outcome", "purchase_probability", "model_version")
    list_filter = ("revenue", "predicted_purchase", "started_at")
    search_fields = ("user__email", "user__username", "user__first_name", "user__last_name")
    readonly_fields = ("session_token", "started_at")
    list_select_related = ("user",)
    ordering = ("-started_at",)

    @admin.display(description="Visitor")
    def visitor(self, obj):
        return obj.user.email if obj.user else "Guest visitor"

    @admin.display(description="Outcome", ordering="revenue")
    def purchase_outcome(self, obj):
        if obj.revenue is True:
            return "Purchased"
        if obj.revenue is False:
            return "Did not purchase"
        return "Pending"


@admin.register(SessionEvent)
class SessionEventAdmin(admin.ModelAdmin):
    list_display = ("event_type", "session", "product", "page_type", "duration_seconds", "created_at")
    list_filter = ("event_type", "page_type", "created_at")
    search_fields = ("session__user__email", "product__name")
    list_select_related = ("session", "session__user", "product")
    ordering = ("-created_at",)
