from django.db.models import Avg
from rest_framework import generics, permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.tracking.features import build_session_features
from apps.tracking.models import ShoppingSession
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
            session = ShoppingSession.objects.get(pk=pk)
        except ShoppingSession.DoesNotExist:
            return Response({"detail": "Session not found."}, status=status.HTTP_404_NOT_FOUND)
        is_admin = getattr(request.user, "role", None) == "ADMIN"
        if not is_admin and session.user_id != request.user.id:
            return Response({"detail": "You can only request a prediction for your own session."}, status=status.HTTP_403_FORBIDDEN)
        try:
            features = build_session_features(session)
            readiness = prediction_readiness(
                features["features"], features["unavailable_features"], session_ended=session.ended_at is not None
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
    queryset = ShoppingSession.objects.exclude(predicted_purchase__isnull=True)


class AdminModelMetricsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        model = model_status()
        known = ShoppingSession.objects.exclude(revenue__isnull=True)
        predictions = ShoppingSession.objects.exclude(predicted_purchase__isnull=True)
        if model["available"]:
            predictions = predictions.filter(model_version=model["version"])
        else:
            predictions = predictions.none()
        evaluated = known.filter(pk__in=predictions.values("pk"))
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
        return Response({
            "model": model,
            "sessions_total": ShoppingSession.objects.count(),
            "sessions_with_known_outcome": known.count(),
            "sessions_with_prediction": ShoppingSession.objects.exclude(predicted_purchase__isnull=True).count(),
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
        })
