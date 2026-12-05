from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from rest_framework import serializers
from .models import SessionEvent, ShoppingSession
from .utils import classify_user_agent, hash_visitor_id

class ShoppingSessionSerializer(serializers.ModelSerializer):
    visitor_id = serializers.UUIDField(write_only=True, required=False)
    analytics_consent = serializers.BooleanField(write_only=True, required=True)
    region = serializers.CharField(max_length=2, required=False, allow_blank=True)
    timezone_name = serializers.CharField(max_length=64, required=False)
    class Meta:
        model = ShoppingSession
        fields = ("id", "session_token", "visitor_id", "analytics_consent", "visitor_type", "operating_system", "browser", "region", "traffic_type", "timezone_name", "started_at", "ended_at", "revenue")
        read_only_fields = ("id", "session_token", "visitor_type", "operating_system", "browser", "started_at", "ended_at", "revenue")
    def validate_region(self, value):
        value = value.strip().upper()
        if value and (len(value) != 2 or not value.isalpha() or not value.isascii()):
            raise serializers.ValidationError("Use a coarse two-letter region code, such as MA.")
        return value
    def validate_analytics_consent(self, value):
        if not value:
            raise serializers.ValidationError("Optional analytics requires an explicit opt-in.")
        return value
    def validate_timezone_name(self, value):
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError as exc:
            raise serializers.ValidationError("Use a valid IANA timezone, such as Africa/Casablanca.") from exc
        return value
    def create(self, validated_data):
        visitor_id = validated_data.pop("visitor_id", None)
        visitor_key = hash_visitor_id(visitor_id) if visitor_id else ""
        request = self.context.get("request")
        user = validated_data.get("user")
        existing_visit = False
        if user:
            existing_visit = ShoppingSession.objects.filter(user=user, analytics_consent=True).exists()
        if visitor_key:
            existing_visit = existing_visit or ShoppingSession.objects.filter(
                visitor_id_hash=visitor_key, analytics_consent=True
            ).exists()
        if existing_visit:
            visitor_type = ShoppingSession.VisitorType.RETURNING
        elif user or visitor_key:
            visitor_type = ShoppingSession.VisitorType.NEW
        else:
            visitor_type = ShoppingSession.VisitorType.OTHER
        user_agent = request.META.get("HTTP_USER_AGENT", "") if request else ""
        operating_system, browser = classify_user_agent(user_agent)
        return ShoppingSession.objects.create(
            visitor_id_hash=visitor_key,
            visitor_type=visitor_type,
            operating_system=operating_system,
            browser=browser,
            **validated_data,
        )


class SessionListSerializer(serializers.ModelSerializer):
    """Safe session summary for owner and admin list responses."""

    class Meta:
        model = ShoppingSession
        fields = (
            "id",
            "user",
            "visitor_type",
            "operating_system",
            "browser",
            "region",
            "traffic_type",
            "started_at",
            "ended_at",
            "revenue",
            "predicted_purchase",
            "purchase_probability",
            "model_version",
        )

class SessionEventSerializer(serializers.ModelSerializer):
    session_token = serializers.CharField(write_only=True, max_length=64)
    class Meta:
        model = SessionEvent
        fields = ("id", "session", "session_token", "product", "event_type", "page_type", "page_path", "duration_seconds", "created_at")
        read_only_fields = ("id", "session", "created_at")
    def validate_page_path(self, value):
        value = value.strip()
        if not value:
            return ""
        parsed = urlsplit(value)
        if parsed.scheme or parsed.netloc or not parsed.path.startswith("/") or parsed.path.startswith("//"):
            raise serializers.ValidationError("Send an internal path such as /product/perfume-slug, without query parameters.")
        return parsed.path[:255]
    def validate_event_type(self, value):
        if value == SessionEvent.EventType.PURCHASE_COMPLETED:
            raise serializers.ValidationError("Purchase events are written by the server after checkout succeeds.")
        return value
    def validate(self, attrs):
        if attrs["event_type"] == SessionEvent.EventType.PAGE_DURATION and attrs.get("duration_seconds") is None:
            raise serializers.ValidationError({"duration_seconds": "Required for PAGE_DURATION events."})
        return attrs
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
        if not session.analytics_consent or session.consent_withdrawn_at:
            raise serializers.ValidationError("Tracking consent is not active for this session.")
        self._session = session
        return value
    def create(self, validated_data):
        validated_data.pop("session_token", None)
        return SessionEvent.objects.create(session=self._session, **validated_data)
