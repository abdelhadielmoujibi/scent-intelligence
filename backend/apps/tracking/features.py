from collections import Counter, defaultdict
from datetime import date, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.utils import timezone

from .models import SessionEvent


PAGE_GROUPS = {
    "ADMINISTRATIVE": {SessionEvent.PageType.ADMINISTRATIVE},
    "INFORMATIONAL": {SessionEvent.PageType.INFORMATIONAL},
    "PRODUCT": {SessionEvent.PageType.PRODUCT, SessionEvent.PageType.CATEGORY},
}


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


def build_session_features(session):
    """Build named candidate features from one session's recorded telemetry.

    UCI-style bounce/exit/page-value metrics remain null until a historical,
    page-level calculation is agreed. Separate session-local proxies are
    returned so they cannot be mistaken for the original UCI definitions.
    """
    events = list(session.events.order_by("created_at").values(
        "event_type", "page_type", "page_path", "duration_seconds", "created_at"
    ))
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
    end_at = session.ended_at or timezone.now()
    session_duration = max(0, int((end_at - session.started_at).total_seconds()))
    page_count = len(page_views)
    has_page_data = page_count > 0
    has_duration_data = bool(durations)
    ended = session.ended_at is not None

    def count_for(group):
        return sum(page_counts.get(page_type, 0) for page_type in PAGE_GROUPS[group]) if has_page_data else None

    def duration_for(group):
        return sum(page_durations.get(page_type, 0) for page_type in PAGE_GROUPS[group]) if has_duration_data else None

    last_page_type = page_views[-1]["page_type"] if ended and page_views else None
    features = {
        "Administrative": count_for("ADMINISTRATIVE"),
        "Administrative_Duration": duration_for("ADMINISTRATIVE"),
        "Informational": count_for("INFORMATIONAL"),
        "Informational_Duration": duration_for("INFORMATIONAL"),
        "ProductRelated": count_for("PRODUCT"),
        "ProductRelated_Duration": duration_for("PRODUCT"),
        "BounceRates": None,
        "ExitRates": None,
        "PageValues": None,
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
    unavailable = {
        "BounceRates": "Needs historical page-level bounce rates; single-page session proxy is supplied separately.",
        "ExitRates": "Needs historical per-page exit denominators; last page type is supplied separately.",
        "PageValues": "Needs historical page-value attribution; it cannot use this session's future purchase outcome.",
    }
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
        "feature_contract_version": "candidate-v1",
        "features": features,
        "unavailable_features": unavailable,
        "observed_outcome": session.revenue,
        "prediction": {
            "class": session.predicted_purchase,
            "probability": session.purchase_probability,
            "model_version": session.model_version or None,
        },
    }
