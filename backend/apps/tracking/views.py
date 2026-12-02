from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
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
