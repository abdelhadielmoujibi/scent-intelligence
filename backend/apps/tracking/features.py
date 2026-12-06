from collections import Counter, defaultdict
from datetime import date, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db.models import Count, F, Max, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.utils import timezone

from .models import SessionEvent, ShoppingSession


PAGE_GROUPS = {
    "ADMINISTRATIVE": {SessionEvent.PageType.ADMINISTRATIVE, SessionEvent.PageType.ACCOUNT},
    "INFORMATIONAL": {
        SessionEvent.PageType.INFORMATIONAL,
        SessionEvent.PageType.HOME,
        SessionEvent.PageType.SEARCH,
    },
    "PRODUCT": {SessionEvent.PageType.PRODUCT, SessionEvent.PageType.CATEGORY},
}
MEANINGFUL_INTERACTIONS = {
    SessionEvent.EventType.CATEGORY_VIEW,
    SessionEvent.EventType.SEARCH,
    SessionEvent.EventType.ADD_TO_CART,
    SessionEvent.EventType.REMOVE_FROM_CART,
    SessionEvent.EventType.CHECKOUT_STARTED,
}
PAGE_VALUE_SURFACE_EVENTS = {
    SessionEvent.EventType.CATEGORY_VIEW,
    SessionEvent.EventType.SEARCH,
    SessionEvent.EventType.ADD_TO_CART,
    SessionEvent.EventType.REMOVE_FROM_CART,
    SessionEvent.EventType.CHECKOUT_STARTED,
}
MODEL_FEATURE_ORDER = (
    "Administrative",
    "Administrative_Duration",
    "Informational",
    "Informational_Duration",
    "ProductRelated",
    "ProductRelated_Duration",
    "Month",
    "VisitorType",
    "Weekend",
)


def _special_day_score(local_date):
    # Black Friday is the day after the fourth Thursday in November.
    # Include adjacent years so the window also works around New Year.
    dates = list(getattr(settings, "SPECIAL_DAY_DATES", []))
    for year in (local_date.year - 1, local_date.year, local_date.year + 1):
        november_first = date(year, 11, 1)
        first_thursday_offset = (3 - november_first.weekday()) % 7
        thanksgiving = november_first + timedelta(days=first_thursday_offset + 21)
        dates.append((thanksgiving + timedelta(days=1)).isoformat())
    window_days = getattr(settings, "SPECIAL_DAY_WINDOW_DAYS", 10)
    distances = []
    for value in dates:
        try:
            special_date = date.fromisoformat(value)
        except (TypeError, ValueError):
            continue
        distance = abs((local_date - special_date).days)
        if distance <= window_days:
            distances.append(max(0.0, 1.0 - distance / max(window_days, 1)))
    return round(max(distances), 4) if distances else 0.0


def _historical_page_rates(session, as_of, page_types):
    """Calculate app-derived bounce/exit rates using data available at as_of.

    Explicitly ended sessions count as complete. Sessions without an explicit
    end count as complete only after the configured inactivity timeout. The
    current session is excluded, and every related event is capped at as_of.
    """
    timeout = timedelta(minutes=getattr(settings, "TRACKING_SESSION_TIMEOUT_MINUTES", 30))
    page_events = SessionEvent.objects.filter(
        event_type=SessionEvent.EventType.PAGE_VIEW,
        created_at__lte=as_of,
    )
    first_page_type = Subquery(
        page_events.filter(session_id=OuterRef("pk"))
        .order_by("created_at", "pk")
        .values("page_type")[:1]
    )
    last_page_type = Subquery(
        page_events.filter(session_id=OuterRef("pk"))
        .order_by("-created_at", "-pk")
        .values("page_type")[:1]
    )
    complete_sessions = (
        ShoppingSession.objects.filter(analytics_consent=True).exclude(pk=session.pk)
        .filter(started_at__lt=as_of)
        .annotate(
            last_activity=Coalesce(
                Max("events__created_at", filter=Q(events__created_at__lte=as_of)),
                F("started_at"),
            ),
            page_view_count=Count(
                "events",
                filter=Q(
                    events__event_type=SessionEvent.EventType.PAGE_VIEW,
                    events__created_at__lte=as_of,
                ),
                distinct=True,
            ),
            interaction_count=Count(
                "events",
                filter=Q(
                    events__event_type__in=MEANINGFUL_INTERACTIONS,
                    events__created_at__lte=as_of,
                ),
                distinct=True,
            ),
            first_page_type=first_page_type,
            last_page_type=last_page_type,
        )
        .filter(
            Q(ended_at__lte=as_of)
            | Q(last_activity__lte=as_of - timeout)
        )
    )

    bounce_denominators = Counter()
    bounce_numerators = Counter()
    exit_numerators = Counter()
    completed_ids = []
    for row in complete_sessions.values(
        "id", "page_view_count", "interaction_count", "first_page_type", "last_page_type"
    ):
        completed_ids.append(row["id"])
        first_type = row["first_page_type"]
        if row["page_view_count"] and first_type:
            bounce_denominators[first_type] += 1
            if row["page_view_count"] == 1 and row["interaction_count"] == 0:
                bounce_numerators[first_type] += 1
        if row["last_page_type"]:
            exit_numerators[row["last_page_type"]] += 1

    page_view_denominators = Counter()
    if completed_ids and page_types:
        aggregates = (
            SessionEvent.objects.filter(
                session_id__in=completed_ids,
                event_type=SessionEvent.EventType.PAGE_VIEW,
                page_type__in=page_types,
                created_at__lte=as_of,
            )
            .values("page_type")
            .annotate(total=Count("id"))
        )
        page_view_denominators.update({row["page_type"]: row["total"] for row in aggregates})

    landing_page = (
        SessionEvent.objects.filter(
            session=session,
            event_type=SessionEvent.EventType.PAGE_VIEW,
            created_at__lte=as_of,
        )
        .order_by("created_at", "pk")
        .values_list("page_type", flat=True)
        .first()
    )
    bounce_denominator = bounce_denominators[landing_page] if landing_page else 0
    minimum_bounce_sessions = max(1, getattr(settings, "TRACKING_MIN_BOUNCE_RATE_SESSIONS", 10))
    bounce_rate = (
        bounce_numerators[landing_page] / bounce_denominator
        if bounce_denominator >= minimum_bounce_sessions
        else None
    )

    page_exit_rates = []
    exit_support = {}
    minimum_exit_views = max(1, getattr(settings, "TRACKING_MIN_EXIT_RATE_PAGE_VIEWS", 10))
    for page_type in page_types:
        denominator = page_view_denominators[page_type]
        exit_support[page_type] = denominator
        if denominator >= minimum_exit_views:
            page_exit_rates.append(exit_numerators[page_type] / denominator)
    exit_rate = sum(page_exit_rates) / len(page_exit_rates) if page_exit_rates else None
    return bounce_rate, exit_rate, {
        "bounce_completed_sessions": bounce_denominator,
        "bounce_minimum_sessions": minimum_bounce_sessions,
        "exit_page_views": exit_support,
        "exit_minimum_page_views": minimum_exit_views,
    }


def build_session_features(session, as_of=None):
    """Build store-session-v2 model inputs and diagnostic values from events available by ``as_of``.

    BounceRates and ExitRates (from earlier completed sessions), PageValues and
    the other non-model values are kept for diagnostics only; they are not
    model inputs in store-session-v2.
    Ground truth and prediction metadata remain separate.
    """
    as_of = as_of or timezone.now()
    events = list(
        session.events.filter(created_at__lte=as_of)
        .order_by("created_at", "pk")
        .values("event_type", "page_type", "page_path", "duration_seconds", "created_at")
    )
    page_views = [e for e in events if e["event_type"] == SessionEvent.EventType.PAGE_VIEW]
    durations = [e for e in events if e["event_type"] == SessionEvent.EventType.PAGE_DURATION]
    page_counts = Counter(e["page_type"] for e in page_views if e["page_type"])
    page_durations = defaultdict(int)
    for event in durations:
        if event["page_type"] and event["duration_seconds"] is not None:
            page_durations[event["page_type"]] += event["duration_seconds"]
    event_counts = Counter(e["event_type"] for e in events)

    tz_name = session.timezone_name or "UTC"
    try:
        session_tz = ZoneInfo(tz_name)
    except Exception:
        session_tz = ZoneInfo("UTC")
    local_start = timezone.localtime(session.started_at, session_tz)
    end_at = min(session.ended_at, as_of) if session.ended_at else as_of
    session_duration = max(0, int((end_at - session.started_at).total_seconds()))
    page_count = len(page_views)
    has_page_data = page_count > 0
    has_duration_data = bool(durations)
    ended = session.ended_at is not None and session.ended_at <= as_of

    def count_for(group):
        return sum(page_counts.get(page_type, 0) for page_type in PAGE_GROUPS[group]) if has_page_data else None

    def duration_for(group):
        return sum(page_durations.get(page_type, 0) for page_type in PAGE_GROUPS[group]) if has_duration_data else None

    last_page_type = page_views[-1]["page_type"] if ended and page_views else None
    current_page_types = {e["page_type"] for e in page_views if e["page_type"]}
    # The current storefront renders search and cart as overlays and category
    # selection as an in-page filter. Their typed events represent those
    # visited surfaces even though they do not navigate to a new route.
    current_page_types.update(
        event["page_type"]
        for event in events
        if event["event_type"] in PAGE_VALUE_SURFACE_EVENTS and event["page_type"]
    )
    page_value_map = getattr(settings, "PAGE_VALUE_MAP", {})
    mapped_values = [page_value_map[page_type] for page_type in current_page_types if page_type in page_value_map]
    page_value = sum(mapped_values) / len(mapped_values) if mapped_values else None
    bounce_rate, exit_rate, rate_support = _historical_page_rates(session, as_of, current_page_types)

    features = {
        "Administrative": count_for("ADMINISTRATIVE"),
        "Administrative_Duration": duration_for("ADMINISTRATIVE"),
        "Informational": count_for("INFORMATIONAL"),
        "Informational_Duration": duration_for("INFORMATIONAL"),
        "ProductRelated": count_for("PRODUCT"),
        "ProductRelated_Duration": duration_for("PRODUCT"),
        "BounceRates": bounce_rate,
        "ExitRates": exit_rate,
        "PageValues": page_value,
        "SpecialDay": _special_day_score(local_start.date()),
        "Month": local_start.strftime("%B"),
        "OperatingSystems": session.operating_system or None,
        "Browser": session.browser or None,
        "Region": session.region or None,
        "TrafficType": session.traffic_type or None,
        "VisitorType": session.visitor_type,
        "Weekend": local_start.weekday() >= 5,
        "SessionDurationSeconds": session_duration,
        "SearchCount": event_counts[SessionEvent.EventType.SEARCH],
        "AddToCartCount": event_counts[SessionEvent.EventType.ADD_TO_CART],
        "RemoveFromCartCount": event_counts[SessionEvent.EventType.REMOVE_FROM_CART],
        "CheckoutStartedCount": event_counts[SessionEvent.EventType.CHECKOUT_STARTED],
        "PageViewCount": page_count if has_page_data else None,
        "SinglePageSessionProxy": (page_count == 1) if ended and has_page_data else None,
        "ExitPageType": last_page_type,
    }
    unavailable = {}
    if bounce_rate is None:
        unavailable["BounceRates"] = (
            f"Need {rate_support['bounce_minimum_sessions']} completed sessions for this landing page type; "
            f"have {rate_support['bounce_completed_sessions']}."
        )
    if exit_rate is None:
        counts = ", ".join(
            f"{page_type}: {count}/{rate_support['exit_minimum_page_views']} page views"
            for page_type, count in rate_support["exit_page_views"].items()
        ) or "no matching page types"
        unavailable["ExitRates"] = f"Need at least {rate_support['exit_minimum_page_views']} prior page views by page type ({counts})."
    if page_value is None:
        unavailable["PageValues"] = "No mapped page types have been viewed in this session."
    if not has_page_data:
        unavailable.update({
            name: "No PAGE_VIEW events have been recorded for this session."
            for name in ("Administrative", "Informational", "ProductRelated", "PageViewCount")
        })
    if not has_duration_data:
        unavailable.update({
            name: "No PAGE_DURATION events have been recorded for this session."
            for name in ("Administrative_Duration", "Informational_Duration", "ProductRelated_Duration")
        })
    for name in ("OperatingSystems", "Browser", "Region"):
        if features[name] is None:
            unavailable[name] = "No value was collected for this session."
    return {
        "feature_contract_version": "store-session-v2",
        "prediction_as_of": as_of,
        "feature_order": list(MODEL_FEATURE_ORDER),
        "features": features,
        "unavailable_features": unavailable,
        "observed_outcome": session.revenue,
        "prediction": {
            "class": session.predicted_purchase,
            "probability": session.purchase_probability,
            "model_version": session.model_version or None,
        },
    }
