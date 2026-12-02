from django.db.models import Avg, F
from rest_framework import generics, permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.tracking.models import ShoppingSession

class IsAdminRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == "ADMIN"

class PredictionSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShoppingSession
        fields = ("id", "user", "started_at", "ended_at", "revenue", "predicted_purchase", "purchase_probability", "model_version")

class SessionPredictionView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, pk):
        # The model interface is intentionally explicit. Never manufacture a score
        # until a versioned inference artifact and its feature contract exist.
        return Response({"detail": "Prediction service is not configured.", "session_id": pk}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

class AdminPredictionListView(generics.ListAPIView):
    serializer_class = PredictionSessionSerializer
    permission_classes = [IsAdminRole]
    queryset = ShoppingSession.objects.exclude(predicted_purchase__isnull=True)

class AdminModelMetricsView(APIView):
    permission_classes = [IsAdminRole]
    def get(self, request):
        known = ShoppingSession.objects.exclude(revenue__isnull=True)
        evaluated = known.exclude(predicted_purchase__isnull=True)
        count = evaluated.count()
        correct = evaluated.filter(revenue=F("predicted_purchase")).count()
        average = ShoppingSession.objects.exclude(purchase_probability__isnull=True).aggregate(value=Avg("purchase_probability"))["value"]
        return Response({"sessions_with_known_outcome": known.count(), "sessions_with_prediction_and_outcome": count,
                         "accuracy": correct / count if count else None, "mean_purchase_probability": average})
