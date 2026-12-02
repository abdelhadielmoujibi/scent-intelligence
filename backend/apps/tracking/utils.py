import hashlib
import hmac

from django.conf import settings


def hash_visitor_id(visitor_id):
    """HMAC a random first-party visitor UUID; never persist the raw value."""
    return hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        str(visitor_id).encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def classify_user_agent(user_agent):
    agent = (user_agent or "").lower()
    if "android" in agent:
        operating_system = "Android"
    elif "iphone" in agent or "ipad" in agent or "ipod" in agent:
        operating_system = "iOS"
    elif "windows" in agent:
        operating_system = "Windows"
    elif "mac os" in agent or "macintosh" in agent:
        operating_system = "macOS"
    elif "linux" in agent:
        operating_system = "Linux"
    else:
        operating_system = "Other"

    if "edg/" in agent or "edge/" in agent:
        browser = "Edge"
    elif "opr/" in agent or "opera" in agent:
        browser = "Opera"
    elif "firefox/" in agent:
        browser = "Firefox"
    elif "chrome/" in agent or "crios/" in agent:
        browser = "Chrome"
    elif "safari/" in agent:
        browser = "Safari"
    else:
        browser = "Other"
    return operating_system, browser
