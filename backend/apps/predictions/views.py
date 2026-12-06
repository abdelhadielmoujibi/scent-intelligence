from datetime import timedelta

from django.conf import settings
from django.db.models import Avg, Case, Count, FloatField, Q, Sum, Value, When
from rest_framework import generics, permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone

from apps.tracking.features import build_session_features
from apps.tracking.models import SessionEvent, ShoppingSession
from .inference import model_status, predict, prediction_readiness


class IsAdminRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == "ADMIN"


class PredictionSessionSerializer(serializers.ModelSerializer):
    suggested_strategy = serializers.SerializerMethodField()

    class Meta:
        model = ShoppingSession
        fields = ("id", "user", "started_at", "ended_at", "revenue", "predicted_purchase", "purchase_probability", "model_version", "suggested_strategy")

    def get_suggested_strategy(self, session):
        if session.revenue is True:
            return {"code": "OUTCOME_PURCHASED", "label": "Purchase completed",
                    "detail": "No conversion prompt. Keep order status and post-purchase information easy to find."}
        if session.revenue is False:
            return {"code": "OUTCOME_NO_PURCHASE", "label": "Outcome recorded",
                    "detail": "Use this session to evaluate the model. Do not send a follow-up unless the customer has opted in."}
        if session.predicted_purchase:
            return {"code": "REDUCE_CHECKOUT_FRICTION", "label": "Support checkout",
                    "detail": "Make delivery, returns, and checkout steps easy to find. Do not apply an automatic discount."}
        return {"code": "SELF_GUIDED_DISCOVERY", "label": "Keep browsing self-guided",
                "detail": "Keep fragrance notes and discovery tools available without an interruptive prompt."}


class SessionPredictionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            session = ShoppingSession.objects.get(pk=pk, analytics_consent=True)
        except ShoppingSession.DoesNotExist:
            return Response({"detail": "Session not found."}, status=status.HTTP_404_NOT_FOUND)
        is_admin = getattr(request.user, "role", None) == "ADMIN"
        if session.consent_withdrawn_at:
            return Response({"detail": "Predictions are disabled after analytics consent is withdrawn."}, status=status.HTTP_403_FORBIDDEN)
        if not is_admin and session.user_id != request.user.id:
            return Response({"detail": "You can only request a prediction for your own session."}, status=status.HTTP_403_FORBIDDEN)
        if session.revenue is not None:
            return Response({
                "detail": "This session's purchase outcome is already recorded; predictions are only available before the outcome is known.",
                "code": "OUTCOME_ALREADY_RECORDED",
                "session_id": session.pk,
            }, status=status.HTTP_409_CONFLICT)
        try:
            features = build_session_features(session)
            readiness = prediction_readiness(
                features["features"],
                features["unavailable_features"],
                session_ended=session.ended_at is not None,
                outcome_recorded=session.revenue is not None,
            )
            if not readiness["ready"]:
                code = readiness["state"]
                response_status = status.HTTP_503_SERVICE_UNAVAILABLE if code == "MODEL_UNAVAILABLE" else status.HTTP_409_CONFLICT
                return Response({"detail": readiness["detail"], "code": code,
                                 "session_id": session.pk, "readiness": readiness}, status=response_status)
            predicted, probability, version = predict(features["features"])
        except OSError:
            return Response({"detail": "Model artifact is unavailable.", "model": model_status()}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except ValueError as exc:
            return Response({"detail": str(exc), "session_id": session.pk,
                             "feature_contract_version": features.get("feature_contract_version"),
                             "unavailable_features": features.get("unavailable_features", {})}, status=status.HTTP_422_UNPROCESSABLE_ENTITY)

        session.predicted_purchase = bool(predicted)
        session.purchase_probability = round(probability, 4)
        session.model_version = version
        session.save(update_fields=("predicted_purchase", "purchase_probability", "model_version"))
        return Response({"session_id": session.pk, "predicted_purchase": bool(predicted),
                         "predicted_label": "PURCHASE_INTENT" if predicted else "BROWSING",
                         "purchase_probability": round(probability, 4), "model_version": version,
                         "prediction_as_of": features["prediction_as_of"]})


class AdminPredictionListView(generics.ListAPIView):
    serializer_class = PredictionSessionSerializer
    permission_classes = [IsAdminRole]
    queryset = ShoppingSession.objects.filter(analytics_consent=True).exclude(predicted_purchase__isnull=True)


class AdminModelMetricsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        model = model_status()
        consented = ShoppingSession.objects.filter(analytics_consent=True)
        known = consented.exclude(revenue__isnull=True)
        predictions = consented.exclude(predicted_purchase__isnull=True)
        if model["available"]:
            predictions = predictions.filter(model_version=model["version"])
        else:
            predictions = predictions.none()
        evaluated = known.filter(pk__in=predictions.values("pk"), purchase_probability__isnull=False)
        count = evaluated.count()
        true_positive = evaluated.filter(revenue=True, predicted_purchase=True).count()
        true_negative = evaluated.filter(revenue=False, predicted_purchase=False).count()
        false_positive = evaluated.filter(revenue=False, predicted_purchase=True).count()
        false_negative = evaluated.filter(revenue=True, predicted_purchase=False).count()
        correct = true_positive + true_negative
        precision = true_positive / (true_positive + false_positive) if true_positive + false_positive else None
        recall = true_positive / (true_positive + false_negative) if true_positive + false_negative else None
        f1 = (2 * precision * recall / (precision + recall)) if precision is not None and recall is not None and precision + recall else None
        specificity = true_negative / (true_negative + false_positive) if true_negative + false_positive else None
        average = predictions.exclude(purchase_probability__isnull=True).aggregate(value=Avg("purchase_probability"))["value"]

        deployed_threshold = float(model.get("decision_threshold", 0.5))
        thresholds = sorted({0.20, 0.35, 0.50, 0.65, round(deployed_threshold, 4)})
        threshold_aggregates = {}
        for index, threshold in enumerate(thresholds):
            predicted_positive = Q(purchase_probability__gte=threshold)
            threshold_aggregates.update({
                f"tp_{index}": Count("pk", filter=Q(revenue=True) & predicted_positive),
                f"fp_{index}": Count("pk", filter=Q(revenue=False) & predicted_positive),
                f"fn_{index}": Count("pk", filter=Q(revenue=True) & ~predicted_positive),
                f"tn_{index}": Count("pk", filter=Q(revenue=False) & ~predicted_positive),
            })
        threshold_counts = evaluated.aggregate(**threshold_aggregates)
        threshold_metrics = []
        for index, threshold in enumerate(thresholds):
            tp = threshold_counts.get(f"tp_{index}") or 0
            fp = threshold_counts.get(f"fp_{index}") or 0
            fn = threshold_counts.get(f"fn_{index}") or 0
            tn = threshold_counts.get(f"tn_{index}") or 0
            threshold_precision = tp / (tp + fp) if tp + fp else None
            threshold_recall = tp / (tp + fn) if tp + fn else None
            threshold_metrics.append({
                "threshold": threshold,
                "sample_size": tp + fp + fn + tn,
                "precision": threshold_precision,
                "recall": threshold_recall,
                "f1": 2 * threshold_precision * threshold_recall / (threshold_precision + threshold_recall)
                if threshold_precision is not None and threshold_recall is not None and threshold_precision + threshold_recall else None,
                "specificity": tn / (tn + fp) if tn + fp else None,
                "confusion_matrix": {"true_negative": tn, "false_positive": fp, "false_negative": fn, "true_positive": tp},
                "is_deployed_threshold": abs(threshold - deployed_threshold) < 0.0001,
            })

        calibration_bins = [
            {"lower_bound": index / 5, "upper_bound": (index + 1) / 5, "sample_size": 0,
             "mean_probability": None, "observed_rate": None}
            for index in range(5)
        ]
        calibration_sums = [{"probability": 0.0, "outcome": 0} for _ in range(5)]
        brier_sum = 0.0
        for probability, revenue in evaluated.values_list("purchase_probability", "revenue").iterator(chunk_size=2000):
            probability = float(probability)
            outcome = int(bool(revenue))
            index = min(int(probability * 5), 4)
            calibration_bins[index]["sample_size"] += 1
            calibration_sums[index]["probability"] += probability
            calibration_sums[index]["outcome"] += outcome
            brier_sum += (probability - outcome) ** 2
        calibration_count = sum(bucket["sample_size"] for bucket in calibration_bins)
        calibration_error = 0.0
        for index, bucket in enumerate(calibration_bins):
            bucket_count = bucket["sample_size"]
            if not bucket_count:
                continue
            bucket["mean_probability"] = calibration_sums[index]["probability"] / bucket_count
            bucket["observed_rate"] = calibration_sums[index]["outcome"] / bucket_count
            calibration_error += bucket_count / max(calibration_count, 1) * abs(bucket["mean_probability"] - bucket["observed_rate"])

        completed = consented.filter(ended_at__isnull=False)
        completed_count = completed.count()
        current_model_completed = completed.filter(pk__in=predictions.values("pk"))
        current_model_coverage = current_model_completed.count()
        view_session_ids = consented.filter(events__event_type=SessionEvent.EventType.PAGE_VIEW).values("pk")
        duration_session_ids = consented.filter(events__event_type=SessionEvent.EventType.PAGE_DURATION).values("pk")
        completed_without_view = completed.exclude(pk__in=view_session_ids).count()
        completed_with_view = completed.filter(pk__in=view_session_ids)
        completed_view_without_duration = completed_with_view.exclude(pk__in=duration_session_ids).count()
        event_counts = {
            row["event_type"]: row["total"]
            for row in SessionEvent.objects.filter(session__analytics_consent=True)
            .values("event_type").annotate(total=Count("id"))
        }
        delivery_error_count = consented.aggregate(value=Sum("telemetry_delivery_errors"))["value"] or 0
        last_error_codes = {
            row["last_telemetry_error_code"]: row["total"]
            for row in consented.exclude(last_telemetry_error_code="")
            .values("last_telemetry_error_code").annotate(total=Count("id"))
        }
        exit_page_support = {
            row["page_type"]: row["total"]
            for row in SessionEvent.objects.filter(
                session__analytics_consent=True,
                session__ended_at__isnull=False,
                event_type=SessionEvent.EventType.PAGE_VIEW,
            ).exclude(page_type="").values("page_type").annotate(total=Count("id"))
        }

        now = timezone.now()
        recent_start = now - timedelta(days=30)
        previous_start = now - timedelta(days=60)
        rolling = {}
        for name, start, end in (("recent_30_days", recent_start, now), ("previous_30_days", previous_start, recent_start)):
            window = consented.filter(ended_at__gte=start, ended_at__lt=end)
            scored = window.filter(model_version=model.get("version")) if model.get("version") else window.none()
            scored = scored.exclude(purchase_probability__isnull=True)
            known_scored = scored.exclude(revenue__isnull=True)
            observed_rate = known_scored.aggregate(value=Avg(Case(
                When(revenue=True, then=Value(1.0)),
                default=Value(0.0),
                output_field=FloatField(),
            )))["value"]
            rolling[name] = {
                "completed_sessions": window.count(),
                "predictions": scored.count(),
                "mean_purchase_probability": scored.aggregate(value=Avg("purchase_probability"))["value"],
                "known_outcomes": known_scored.count(),
                "observed_purchase_rate": observed_rate,
            }
        recent_score = rolling["recent_30_days"]["mean_purchase_probability"]
        previous_score = rolling["previous_30_days"]["mean_purchase_probability"]
        score_shift = float(recent_score - previous_score) if recent_score is not None and previous_score is not None else None
        recent_outcome_rate = rolling["recent_30_days"]["observed_purchase_rate"]
        previous_outcome_rate = rolling["previous_30_days"]["observed_purchase_rate"]
        outcome_rate_shift = (
            float(recent_outcome_rate - previous_outcome_rate)
            if recent_outcome_rate is not None and previous_outcome_rate is not None else None
        )

        return Response({
            "model": model,
            "sessions_total": consented.count(),
            "sessions_with_known_outcome": known.count(),
            "sessions_with_prediction": consented.exclude(predicted_purchase__isnull=True).count(),
            "predictions_for_current_model": predictions.count(),
            "sessions_with_prediction_and_outcome": count,
            "accuracy": correct / count if count else None,
            "precision": precision,
            "recall": recall,
            "f1": f1,
            "specificity": specificity,
            "mean_purchase_probability": average,
            "confusion_matrix": {"true_negative": true_negative, "false_positive": false_positive,
                                 "false_negative": false_negative, "true_positive": true_positive},
            "store_evaluation": {
                "model_version": model.get("version"),
                "sample_size": count,
                "brier_score": brier_sum / calibration_count if calibration_count else None,
                "expected_calibration_error": calibration_error if calibration_count else None,
                "calibration_bins": calibration_bins,
                "threshold_metrics": threshold_metrics,
                "completed_sessions": completed_count,
                "prediction_coverage": current_model_coverage / completed_count if completed_count else None,
                "prediction_coverage_count": current_model_coverage,
                "known_outcome_coverage": known.filter(ended_at__isnull=False).count() / completed_count if completed_count else None,
                "outcome_purchase_rate": known.filter(ended_at__isnull=False, revenue=True).count() / max(known.filter(ended_at__isnull=False).count(), 1) if completed_count else None,
                "rolling_30_day": rolling,
                "mean_score_shift": score_shift,
                "observed_purchase_rate_shift": outcome_rate_shift,
                "drift_note": "Score shift is a descriptive monitoring signal, not a feature-drift test or a reason to change the model automatically.",
            },
            "telemetry_coverage": {
                "consented_sessions": consented.count(),
                "completed_sessions": completed_count,
                "sessions_with_page_view": consented.filter(events__event_type=SessionEvent.EventType.PAGE_VIEW).distinct().count(),
                "sessions_with_page_duration": consented.filter(events__event_type=SessionEvent.EventType.PAGE_DURATION).distinct().count(),
                "completed_without_page_view": completed_without_view,
                "completed_with_page_view_without_duration": completed_view_without_duration,
                "event_counts": event_counts,
                "delivery_errors": delivery_error_count,
                "sessions_with_last_delivery_error_by_code": last_error_codes,
                "historical_exit_page_views": exit_page_support,
                "minimum_bounce_sessions": getattr(settings, "TRACKING_MIN_BOUNCE_RATE_SESSIONS", 10),
                "minimum_exit_page_views": getattr(settings, "TRACKING_MIN_EXIT_RATE_PAGE_VIEWS", 10),
                "readiness_note": "Page-view and duration gaps are direct coverage signals. Per-session feature inspection reports the exact history-support readiness reason.",
            },
        })
