from datetime import timedelta
from math import pi

from django.contrib.admin import AdminSite
from django.contrib.admin.apps import AdminConfig
from django.contrib.auth import get_user_model
from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone


class ScentAdminConfig(AdminConfig):
    default_site = "config.admin.ScentAdminSite"


class ScentAdminSite(AdminSite):
    site_header = "Scent Intelligence"
    site_title = "Scent Intelligence Admin"
    index_title = "Store overview"
    index_template = "admin/scent_index.html"

    def index(self, request, extra_context=None):
        from apps.catalog.models import Product
        from apps.predictions.inference import model_status
        from apps.tracking.models import ShoppingSession

        sessions = ShoppingSession.objects.all()
        today = timezone.localdate()
        first_day = today - timedelta(days=13)
        visits_by_day = {
            row["day"]: row["total"]
            for row in sessions.filter(started_at__date__range=(first_day, today))
            .annotate(day=TruncDate("started_at"))
            .values("day")
            .annotate(total=Count("id"))
        }
        daily_values = [visits_by_day.get(first_day + timedelta(days=offset), 0) for offset in range(14)]
        actual_visits = sessions.count()
        show_sample_analytics = actual_visits == 0
        if show_sample_analytics:
            # Preview-only figures are internally consistent and never saved.
            daily_values = [4, 5, 6, 5, 7, 6, 8, 7, 9, 8, 10, 9, 8, 8]
        daily_scale = max(max(daily_values, default=0), 1)
        session_chart = []
        for offset, value in enumerate(daily_values):
            height = round(value / daily_scale * 132)
            day = first_day + timedelta(days=offset)
            session_chart.append({
                "day": day,
                "count": value,
                "x": 48 + offset * 51,
                "y": 180 - height,
                "height": height,
            })
        session_grid = []
        for value in sorted({daily_scale // 2, daily_scale}):
            if value == 0:
                continue
            session_grid.append({
                "value": value,
                "y": 180 - round(value / daily_scale * 132),
            })

        outcome_counts = [
            ("Purchased", sessions.filter(revenue=True).count(), "purchased"),
            ("Did not purchase", sessions.filter(revenue=False).count(), "not-purchased"),
            ("Outcome pending", sessions.filter(revenue__isnull=True).count(), "pending"),
        ]
        if show_sample_analytics:
            outcome_counts = [
                ("Purchased", 18, "purchased"),
                ("Did not purchase", 72, "not-purchased"),
                ("Outcome pending", 10, "pending"),
            ]
        outcome_total = sum(count for _, count, _ in outcome_counts)
        outcome_scale = max(outcome_total, 1)
        outcome_chart = [
            {"label": label, "count": count, "kind": kind, "percent": round(count / outcome_scale * 100)}
            for label, count, kind in outcome_counts
            if count > 0
        ]

        donut_circumference = round(2 * pi * 52, 2)
        donut_offset = 0
        outcome_donut = []
        for row in outcome_chart:
            arc = round(donut_circumference * row["count"] / outcome_scale, 2)
            outcome_donut.append({**row, "arc": arc, "offset": round(-donut_offset, 2)})
            donut_offset += arc

        # Model accuracy is based only on saved predictions that now have a
        # recorded outcome, using the currently configured model version.
        active_model = model_status()
        evaluated_predictions = sessions.filter(
            analytics_consent=True,
            revenue__isnull=False,
            predicted_purchase__isnull=False,
            purchase_probability__isnull=False,
            model_version=active_model["version"],
        ) if active_model["available"] else sessions.none()
        prediction_total = evaluated_predictions.count()
        prediction_correct = evaluated_predictions.filter(
            Q(revenue=True, predicted_purchase=True)
            | Q(revenue=False, predicted_purchase=False)
        ).count()
        prediction_incorrect = prediction_total - prediction_correct
        prediction_accuracy = round(prediction_correct / prediction_total * 100) if prediction_total else None
        prediction_accuracy_arc = round(donut_circumference * prediction_correct / prediction_total, 2) if prediction_total else 0

        stock_products = list(
            Product.objects.filter(is_active=True).order_by("-stock", "name").values("name", "stock")[:8]
        )
        stock_scale = max(max((row["stock"] for row in stock_products), default=0), 1)
        stock_chart = [
            {**row, "percent": round(row["stock"] / stock_scale * 100), "is_low": row["stock"] <= 5}
            for row in stock_products
        ]

        if show_sample_analytics:
            sample_now = timezone.now()
            top_visitors = [
                {
                    "email": "sample.customer01@example.com",
                    "visit_count": 8,
                    "purchase_count": 3,
                    "no_purchase_count": 4,
                    "last_visit": sample_now - timedelta(minutes=12),
                    "is_sample": True,
                },
                {
                    "email": "sample.customer02@example.com",
                    "visit_count": 5,
                    "purchase_count": 1,
                    "no_purchase_count": 3,
                    "last_visit": sample_now - timedelta(hours=5),
                    "is_sample": True,
                },
            ]
            recent_sessions = [
                {"visitor_label": "sample.customer01@example.com", "started_at": sample_now - timedelta(minutes=12), "event_count": 7, "revenue": True, "is_sample": True},
                {"visitor_label": "Guest · sample visit", "started_at": sample_now - timedelta(minutes=38), "event_count": 4, "revenue": False, "is_sample": True},
                {"visitor_label": "sample.customer02@example.com", "started_at": sample_now - timedelta(hours=2), "event_count": 9, "revenue": None, "is_sample": True},
                {"visitor_label": "Guest · sample visit", "started_at": sample_now - timedelta(hours=4), "event_count": 3, "revenue": False, "is_sample": True},
                {"visitor_label": "sample.customer01@example.com", "started_at": sample_now - timedelta(days=1), "event_count": 11, "revenue": True, "is_sample": True},
            ]
        else:
            top_visitors = list(
                get_user_model().objects.filter(shopping_sessions__isnull=False).annotate(
                    visit_count=Count("shopping_sessions"),
                    purchase_count=Count("shopping_sessions", filter=Q(shopping_sessions__revenue=True)),
                    no_purchase_count=Count("shopping_sessions", filter=Q(shopping_sessions__revenue=False)),
                    last_visit=Max("shopping_sessions__started_at"),
                ).order_by("-last_visit")[:20]
            )
            recent_sessions = list(sessions.select_related("user").annotate(event_count=Count("events"))[:20])

        identified_visitors = sessions.filter(user__isnull=False).values("user_id").distinct().count()
        guest_visits = sessions.filter(user__isnull=True).count()
        purchases = sessions.filter(revenue=True).count()
        no_purchases = sessions.filter(revenue=False).count()
        pending_outcomes = sessions.filter(revenue__isnull=True).count()
        if show_sample_analytics:
            dashboard_visits = 100
            identified_visitors = 2
            guest_visits = 98
            purchases = 18
            no_purchases = 72
            pending_outcomes = 10
        else:
            dashboard_visits = actual_visits

        def display_count(value):
            return value if value else "—"

        extra_context = extra_context or {}
        extra_context.update(self._model_accuracy_context())
        extra_context.update(self._offer_experiment_context())
        extra_context.update({
            "dashboard_total_users": display_count(get_user_model().objects.count()),
            "dashboard_active_products": display_count(Product.objects.filter(is_active=True).count()),
            "dashboard_stock_units": display_count(Product.objects.filter(is_active=True).aggregate(total=Sum("stock"))["total"] or 0),
            # A count, not "Clear": with no active products there is nothing to
            # report ("—"); otherwise 0 is a real, good answer.
            "dashboard_low_stock": (
                Product.objects.filter(is_active=True, stock__lte=5).count()
                if Product.objects.filter(is_active=True).exists() else "—"
            ),
            "dashboard_low_stock_hint": (
                "Products with 5 units or fewer"
                if Product.objects.filter(is_active=True).exists() else "No active products yet"
            ),
            "dashboard_visits": display_count(dashboard_visits),
            "dashboard_show_sample_analytics": show_sample_analytics,
            "dashboard_identified_visitors": display_count(identified_visitors),
            "dashboard_guest_visits": display_count(guest_visits),
            "dashboard_purchases": display_count(purchases),
            "dashboard_no_purchases": display_count(no_purchases),
            "dashboard_pending_outcomes": display_count(pending_outcomes),
            "dashboard_session_chart": session_chart,
            "dashboard_session_grid": session_grid,
            "dashboard_outcome_chart": outcome_chart,
            "dashboard_outcome_donut": outcome_donut,
            "dashboard_outcome_total": outcome_total or actual_visits,
            "dashboard_donut_circumference": donut_circumference,
            "dashboard_prediction_total": prediction_total,
            "dashboard_prediction_correct": prediction_correct,
            "dashboard_prediction_incorrect": prediction_incorrect,
            "dashboard_prediction_accuracy": prediction_accuracy,
            "dashboard_prediction_accuracy_arc": prediction_accuracy_arc,
            "dashboard_prediction_model_version": active_model["version"] if active_model["available"] else "",
            "dashboard_prediction_model_available": active_model["available"],
            "dashboard_stock_chart": stock_chart,
            "dashboard_recent_sessions": recent_sessions,
            "dashboard_top_visitors": top_visitors,
        })
        return super().index(request, extra_context=extra_context)

    @staticmethod
    def _offer_experiment_context():
        """Coupon experiment: purchase rate with vs. without a coupon.

        Only visitors the model predicted would NOT buy are compared; they were
        randomly split between a coupon (treatment) and no coupon (control).
        Rates use finished sessions with a known outcome only.
        """
        from apps.offers.services import experiment_summary

        summary = experiment_summary()
        return {
            "offer_enabled": summary["enabled"],
            "offer_percent_off": summary["percent_off"],
            "offer_control_share": summary["control_share_percent"],
            "offer_arms": summary["arms"],
            "offer_uplift": summary["uplift_points"],
            "offer_not_targeted": summary["not_targeted"],
            "offer_small_sample": summary["small_sample"],
        }

    @staticmethod
    def _model_accuracy_context():
        """How often stored predictions matched the real purchase outcome.

        Only real data is used (never the sample preview values): consented
        sessions that have both a stored prediction from the active model and
        an observed outcome.
        """
        from apps.predictions.inference import model_status
        from apps.tracking.models import ShoppingSession

        model = model_status()
        version = model.get("version")
        predicted = ShoppingSession.objects.filter(analytics_consent=True, predicted_purchase__isnull=False)
        if version:
            predicted = predicted.filter(model_version=version)
        evaluated = predicted.filter(revenue__isnull=False)
        counts = evaluated.aggregate(
            tp=Count("pk", filter=Q(predicted_purchase=True, revenue=True)),
            tn=Count("pk", filter=Q(predicted_purchase=False, revenue=False)),
            fp=Count("pk", filter=Q(predicted_purchase=True, revenue=False)),
            fn=Count("pk", filter=Q(predicted_purchase=False, revenue=True)),
        )
        total = sum(counts.values())
        correct = counts["tp"] + counts["tn"]
        purchases = counts["tp"] + counts["fn"]

        def percent(part, whole):
            return round(part / whole * 100, 1) if whole else None

        # Donut slices: the two kinds of correct answer, then the two mistakes,
        # drawn with the same stroke-dasharray technique as the outcome donut.
        circumference = round(2 * pi * 52, 2)
        slices = [
            ("tp", "Correct · predicted buy, bought", "correct-buy"),
            ("tn", "Correct · predicted no buy, didn't buy", "correct-nobuy"),
            ("fp", "Wrong · predicted buy, didn't buy", "wrong-buy"),
            ("fn", "Wrong · missed a buyer", "wrong-missed"),
        ]
        visible = [s for s in slices if counts[s[0]] > 0]
        gap = 2 if len(visible) > 1 else 0  # surface gap between adjacent slices
        model_donut, offset = [], 0.0
        for key, label, kind in slices:
            count = counts[key]
            arc = circumference * count / total if total else 0
            model_donut.append({
                "label": label,
                "kind": kind,
                "count": count,
                "percent": percent(count, total) or 0,
                "arc": round(max(arc - gap, 0), 2),
                "offset": round(-offset, 2),
                "visible": count > 0,
            })
            offset += arc

        benchmark = model.get("training_metrics") or {}
        benchmark_accuracy = benchmark.get("accuracy")
        test_purchase_rate = benchmark.get("test_purchase_rate")
        return {
            "model_available": model.get("available", False),
            "model_version": version,
            "model_evaluated": total,
            "model_correct": correct,
            "model_wrong": total - correct,
            "model_accuracy": percent(correct, total),
            # A model that always says "no purchase" would score this; real
            # accuracy should be compared against it, not against 0%.
            "model_baseline_accuracy": percent(max(purchases, total - purchases), total),
            "model_purchases_caught": percent(counts["tp"], purchases),
            "model_counts": counts,
            "model_donut": model_donut,
            "model_donut_circumference": circumference,
            "model_pending_outcome": predicted.filter(revenue__isnull=True).count(),
            "model_small_sample": 0 < total < 30,
            "model_benchmark_accuracy": round(benchmark_accuracy * 100, 1) if benchmark_accuracy is not None else None,
            "model_benchmark_baseline": round((1 - test_purchase_rate) * 100, 1) if test_purchase_rate is not None else None,
        }
