import secrets

from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.models import User
from apps.predictions.inference import prediction_readiness
from .features import build_session_features
from .models import SessionEvent, ShoppingSession
from .serializers import SessionEventSerializer, SessionListSerializer, ShoppingSessionSerializer


class SessionPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100


class SessionListCreateView(generics.ListCreateAPIView):
    serializer_class = ShoppingSessionSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = SessionPagination

    def get_serializer_class(self):
        if self.request.method == "GET":
            return SessionListSerializer
        return ShoppingSessionSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and user.role == User.Role.ADMIN:
            if self.request.query_params.get("owner") == "self":
                queryset = ShoppingSession.objects.filter(user=user, analytics_consent=True)
            else:
                queryset = ShoppingSession.objects.filter(analytics_consent=True)
        elif user.is_authenticated:
            queryset = ShoppingSession.objects.filter(user=user, analytics_consent=True)
        else:
            queryset = ShoppingSession.objects.none()

        status_filter = self.request.query_params.get("status", "").strip().lower()
        if status_filter == "active":
            queryset = queryset.filter(ended_at__isnull=True)
        elif status_filter == "completed":
            queryset = queryset.filter(ended_at__isnull=False)
        elif status_filter:
            raise ValidationError({"status": "Choose active or completed."})

        visitor_type = self.request.query_params.get("visitor_type", "").strip()
        visitor_types = {value for value, _label in ShoppingSession.VisitorType.choices}
        if visitor_type:
            if visitor_type not in visitor_types:
                raise ValidationError({"visitor_type": "Choose a supported visitor type."})
            queryset = queryset.filter(visitor_type=visitor_type)

        outcome = self.request.query_params.get("outcome", "").strip().lower()
        outcome_filters = {
            "purchased": {"revenue": True},
            "no_purchase": {"revenue": False},
            "unknown": {"revenue__isnull": True},
        }
        if outcome:
            if outcome not in outcome_filters:
                raise ValidationError({"outcome": "Choose purchased, no_purchase, or unknown."})
            queryset = queryset.filter(**outcome_filters[outcome])

        search = self.request.query_params.get("q", "").strip()
        if search:
            if not search.isdecimal():
                raise ValidationError({"q": "Search by numeric session ID."})
            queryset = queryset.filter(pk=int(search))

        return queryset.order_by("-started_at", "-pk")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user if self.request.user.is_authenticated else None)

class EventCreateView(generics.CreateAPIView):
    serializer_class = SessionEventSerializer
    permission_classes = [permissions.AllowAny]

class SessionFeaturesView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request, pk):
        session = get_object_or_404(
            ShoppingSession, pk=pk, analytics_consent=True, consent_withdrawn_at__isnull=True
        )
        is_admin = request.user.is_authenticated and request.user.role == User.Role.ADMIN
        is_owner = request.user.is_authenticated and session.user_id == request.user.id
        supplied_token = request.headers.get("X-Session-Token", "")
        has_guest_token = secrets.compare_digest(supplied_token, session.session_token)
        if not (is_admin or is_owner or has_guest_token):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("A valid session token or session owner account is required.")
        data = build_session_features(session)
        data["prediction_readiness"] = prediction_readiness(
            data["features"],
            data["unavailable_features"],
            session_ended=session.ended_at is not None,
            outcome_recorded=session.revenue is not None,
        )
        return Response(data)

class SessionEndView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request, pk):
        session = get_object_or_404(ShoppingSession, pk=pk, analytics_consent=True, consent_withdrawn_at__isnull=True)
        token = request.data.get("session_token")
        if not token or not secrets.compare_digest(str(token), session.session_token):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("A valid session token is required.")
        if session.user_id and (not request.user.is_authenticated or session.user_id != request.user.id):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("This session belongs to another customer.")
        changed_fields = []
        if not session.ended_at:
            session.ended_at = timezone.now()
            changed_fields.append("ended_at")
        if session.revenue is None:
            session.revenue = False
            changed_fields.append("revenue")
        if changed_fields:
            session.save(update_fields=changed_fields)
        return Response(ShoppingSessionSerializer(session).data, status=status.HTTP_200_OK)


class SessionConsentView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        session = get_object_or_404(ShoppingSession, pk=pk, analytics_consent=True)
        token = str(request.data.get("session_token", ""))
        if not token or not secrets.compare_digest(token, session.session_token):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("A valid session token is required.")
        if session.user_id and (not request.user.is_authenticated or session.user_id != request.user.id):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("This session belongs to another customer.")
        if request.data.get("analytics_consent") is not False:
            raise ValidationError({"analytics_consent": "Only consent withdrawal is supported for an existing session."})
        if session.consent_withdrawn_at is None:
            session.consent_withdrawn_at = timezone.now()
            session.save(update_fields=("consent_withdrawn_at",))
        return Response({"tracking_stopped": True}, status=status.HTTP_200_OK)


class TelemetryDeliveryErrorView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = str(request.data.get("session_token", ""))
        code = request.data.get("error_code", "")
        allowed_codes = {value for value, _label in ShoppingSession.DeliveryErrorCode.choices}
        if not isinstance(code, str) or code not in allowed_codes:
            raise ValidationError({"error_code": "Choose NETWORK, HTTP_4XX, or HTTP_5XX."})
        try:
            session = ShoppingSession.objects.get(session_token=token)
        except ShoppingSession.DoesNotExist:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("A valid session token is required.")
        if not session.analytics_consent or session.consent_withdrawn_at:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Tracking consent is not active for this session.")
        if session.user_id and (not request.user.is_authenticated or session.user_id != request.user.id):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("This session belongs to another customer.")
        ShoppingSession.objects.filter(pk=session.pk).update(
            telemetry_delivery_errors=F("telemetry_delivery_errors") + 1,
            last_telemetry_error_code=code,
            last_telemetry_error_at=timezone.now(),
        )
        return Response({"recorded": True}, status=status.HTTP_202_ACCEPTED)
