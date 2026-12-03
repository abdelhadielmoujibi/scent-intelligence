import secrets

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.models import User
from apps.predictions.inference import prediction_readiness
from .features import build_session_features
from .models import SessionEvent, ShoppingSession
from .serializers import SessionEventSerializer, ShoppingSessionSerializer

class SessionListCreateView(generics.ListCreateAPIView):
    serializer_class = ShoppingSessionSerializer
    permission_classes = [permissions.AllowAny]
    def get_queryset(self):
        if self.request.user.is_authenticated: return ShoppingSession.objects.filter(user=self.request.user)
        return ShoppingSession.objects.none()
    def perform_create(self, serializer):
        serializer.save(user=self.request.user if self.request.user.is_authenticated else None)

class EventCreateView(generics.CreateAPIView):
    serializer_class = SessionEventSerializer
    permission_classes = [permissions.AllowAny]

class SessionFeaturesView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request, pk):
        session = get_object_or_404(ShoppingSession, pk=pk)
        is_admin = request.user.is_authenticated and request.user.role == User.Role.ADMIN
        is_owner = request.user.is_authenticated and session.user_id == request.user.id
        supplied_token = request.headers.get("X-Session-Token", "")
        has_guest_token = secrets.compare_digest(supplied_token, session.session_token)
        if not (is_admin or is_owner or has_guest_token):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("A valid session token or session owner account is required.")
        data = build_session_features(session)
        data["prediction_readiness"] = prediction_readiness(
            data["features"], data["unavailable_features"], session_ended=session.ended_at is not None
        )
        return Response(data)

class SessionEndView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request, pk):
        session = get_object_or_404(ShoppingSession, pk=pk)
        token = request.data.get("session_token")
        if not token or token != session.session_token:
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
