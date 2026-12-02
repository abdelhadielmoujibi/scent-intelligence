from django.contrib.admin import AdminSite
from django.contrib.admin.apps import AdminConfig
from django.contrib.auth import get_user_model
from django.db.models import Count, Max, Q, Sum


class ScentAdminConfig(AdminConfig):
    default_site = "config.admin.ScentAdminSite"


class ScentAdminSite(AdminSite):
    site_header = "Scent Intelligence"
    site_title = "Scent Intelligence Admin"
    index_title = "Store overview"
    index_template = "admin/scent_index.html"

    def index(self, request, extra_context=None):
        from apps.catalog.models import Product
        from apps.tracking.models import ShoppingSession

        sessions = ShoppingSession.objects.all()
        extra_context = extra_context or {}
        extra_context.update({
            "dashboard_total_users": get_user_model().objects.count(),
            "dashboard_active_products": Product.objects.filter(is_active=True).count(),
            "dashboard_stock_units": Product.objects.filter(is_active=True).aggregate(total=Sum("stock"))["total"] or 0,
            "dashboard_low_stock": Product.objects.filter(is_active=True, stock__lte=5).count(),
            "dashboard_visits": sessions.count(),
            "dashboard_identified_visitors": sessions.filter(user__isnull=False).values("user_id").distinct().count(),
            "dashboard_guest_visits": sessions.filter(user__isnull=True).count(),
            "dashboard_purchases": sessions.filter(revenue=True).count(),
            "dashboard_no_purchases": sessions.filter(revenue=False).count(),
            "dashboard_pending_outcomes": sessions.filter(revenue__isnull=True).count(),
            "dashboard_recent_sessions": sessions.select_related("user").annotate(event_count=Count("events"))[:20],
            "dashboard_top_visitors": get_user_model().objects.filter(shopping_sessions__isnull=False).annotate(
                visit_count=Count("shopping_sessions"),
                purchase_count=Count("shopping_sessions", filter=Q(shopping_sessions__revenue=True)),
                no_purchase_count=Count("shopping_sessions", filter=Q(shopping_sessions__revenue=False)),
                last_visit=Max("shopping_sessions__started_at"),
            ).order_by("-last_visit")[:20],
        })
        return super().index(request, extra_context=extra_context)
