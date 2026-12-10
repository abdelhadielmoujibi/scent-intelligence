"""Django settings for the Scent Intelligence API."""
import environ
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
env = environ.Env(DEBUG=(bool, False))
environ.Env.read_env(BASE_DIR.parent / ".env")

SECRET_KEY = env("DJANGO_SECRET_KEY", default="unsafe-development-key-change-me")
DEBUG = env("DEBUG")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=["http://localhost:3000", "http://127.0.0.1:3000"])
SPECIAL_DAY_DATES = env.list("SPECIAL_DAY_DATES", default=[])
SPECIAL_DAY_WINDOW_DAYS = env.int("SPECIAL_DAY_WINDOW_DAYS", default=10)
TRACKING_SESSION_TIMEOUT_MINUTES = env.int("TRACKING_SESSION_TIMEOUT_MINUTES", default=30)
TRACKING_MIN_BOUNCE_RATE_SESSIONS = env.int("TRACKING_MIN_BOUNCE_RATE_SESSIONS", default=10)
TRACKING_MIN_EXIT_RATE_PAGE_VIEWS = env.int("TRACKING_MIN_EXIT_RATE_PAGE_VIEWS", default=10)
# Model-driven coupon offers (apps.offers). Visitors predicted NOT to buy are
# randomly split: OFFER_CONTROL_SHARE get no coupon (control group), the rest
# get OFFER_PERCENT_OFF % off. Predicted buyers never get a coupon.
OFFER_ENABLED = env.bool("OFFER_ENABLED", default=True)
OFFER_PERCENT_OFF = env.int("OFFER_PERCENT_OFF", default=10)
OFFER_CONTROL_SHARE = env.float("OFFER_CONTROL_SHARE", default=0.2)
OFFER_MIN_PRODUCT_VIEWS = env.int("OFFER_MIN_PRODUCT_VIEWS", default=2)
OFFER_VALID_HOURS = env.int("OFFER_VALID_HOURS", default=24)
# Demo mode: every visitor who reaches OFFER_MIN_PRODUCT_VIEWS gets a coupon,
# whatever the model says. The model still runs (when it has enough data) and
# its score is stored, but the offer is tagged "+demo" so experiment data stays honest.
OFFER_DEMO_MODE = env.bool("OFFER_DEMO_MODE", default=False)
# Set this to the artifact trained for the store-session-v2 feature contract.
ML_MODEL_PATH = env("ML_MODEL_PATH", default=str(BASE_DIR.parent / "model" / "decision_tree" / "tracker_compatible_model.pkl"))
# Retained only as a diagnostic feature; it is excluded from store-session-v2 inference.
PAGE_VALUE_MAP = {
    "HOME": 0.2,
    "CATEGORY": 1.0,
    "PRODUCT": 3.0,
    "SEARCH": 1.5,
    "CART": 4.0,
    "CHECKOUT": 5.0,
    "ACCOUNT": 0.5,
}

INSTALLED_APPS = [
    "config.admin.ScentAdminConfig", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "corsheaders", "rest_framework", "rest_framework_simplejwt", "drf_spectacular",
    "apps.accounts", "apps.catalog", "apps.cart", "apps.orders",
    "apps.tracking", "apps.predictions", "apps.offers",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware", "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware", "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware", "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "config.urls"
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "DIRS": [BASE_DIR / "templates"], "APP_DIRS": True,
              "OPTIONS": {"context_processors": ["django.template.context_processors.request",
              "django.contrib.auth.context_processors.auth", "django.contrib.messages.context_processors.messages"]}}]
WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {"default": {"ENGINE": "django.db.backends.postgresql", "NAME": env("DB_NAME", default="scent_db"),
    "USER": env("DB_USER", default="scent_user"), "PASSWORD": env("DB_PASSWORD", default="local_dev_password"),
    "HOST": env("DB_HOST", default="db"), "PORT": env("DB_PORT", default="5432")}}

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework_simplejwt.authentication.JWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticatedOrReadOnly"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}
SPECTACULAR_SETTINGS = {"TITLE": "Scent Intelligence API", "DESCRIPTION": "Perfume store and purchase-intention API", "VERSION": "1.0.0"}
