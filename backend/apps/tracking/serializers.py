from rest_framework import serializers
from .models import SessionEvent, ShoppingSession

class ShoppingSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShoppingSession
        fields = ("id", "session_token", "started_at", "ended_at", "revenue")
        read_only_fields = ("id", "session_token", "started_at", "ended_at", "revenue")

class SessionEventSerializer(serializers.ModelSerializer):
    session_token = serializers.CharField(write_only=True, max_length=64)
    class Meta:
        model = SessionEvent
        fields = ("id", "session", "session_token", "product", "event_type", "page_type", "duration_seconds", "created_at")
        read_only_fields = ("id", "session", "created_at")
    def validate_session_token(self, value):
        from .models import ShoppingSession
        from rest_framework import serializers
        try:
            session = ShoppingSession.objects.get(session_token=value)
        except ShoppingSession.DoesNotExist:
            raise serializers.ValidationError("Unknown session token.")
        request = self.context.get("request")
        if session.user_id and (not request.user.is_authenticated or session.user_id != request.user.id):
            raise serializers.ValidationError("This session belongs to another customer.")
        if session.ended_at:
            raise serializers.ValidationError("Session is already closed.")
        self._session = session
        return value
    def create(self, validated_data):
        validated_data.pop("session_token", None)
        return SessionEvent.objects.create(session=self._session, **validated_data)
