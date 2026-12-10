import secrets

from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.tracking.models import ShoppingSession

from .services import (
    CouponError,
    OfferNotReady,
    evaluate_session,
    experiment_summary,
    find_redeemable,
    offer_settings,
    public_offer,
)


class IsAdminRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == "ADMIN"


class AdminExperimentView(APIView):
    """GET /api/offers/admin/experiment/ — coupon vs. control results (admin only)."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(experiment_summary())


class SessionOfferView(APIView):
    """POST /api/offers/sessions/{id}/evaluate/

    Called by the storefront during a visit. Requires the session token in the
    X-Session-Token header (and the owner's login for account sessions).
    Responses: 200 offer / no_offer / disabled, or 202 pending.
    """

    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        if not offer_settings()["enabled"]:
            return Response({"status": "disabled"})
        session = get_object_or_404(
            ShoppingSession, pk=pk, analytics_consent=True, consent_withdrawn_at__isnull=True
        )
        token = request.headers.get("X-Session-Token", "")
        if not token or not secrets.compare_digest(token, session.session_token):
            raise PermissionDenied("A valid session token is required.")
        if session.user_id and (not request.user.is_authenticated or session.user_id != request.user.id):
            raise PermissionDenied("This session belongs to another customer.")
        try:
            offer = evaluate_session(session)
        except OfferNotReady as exc:
            if exc.reason in ("SESSION_CLOSED", "MODEL_UNAVAILABLE", "FEATURE_CONTRACT_MISMATCH"):
                return Response({"status": "no_offer"})
            return Response({"status": "pending", "reason": exc.reason}, status=status.HTTP_202_ACCEPTED)
        return Response(public_offer(offer))


class CouponCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)


class CouponValidateView(APIView):
    """POST /api/offers/coupons/validate/  {"code": "ABIR-XXXXXX"}"""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        data = CouponCodeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            offer = find_redeemable(data.validated_data["code"], request.user)
        except CouponError as exc:
            return Response({"code": exc.code, "detail": exc.detail}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"code": offer.code, "percent_off": offer.percent_off, "expires_at": offer.expires_at})
