"""Environment configuration. Everything here comes from backend/.env (see .env.example)."""
import os
import secrets

try:
    from dotenv import load_dotenv

    load_dotenv()
except Exception:  # python-dotenv is optional
    pass


def _bool(value, default=False):
    if value is None or value == "":
        return default
    return str(value).strip().lower() in ("1", "true", "yes", "on")


class Settings:
    # Database. With no MONGO_URL the app runs on an in-memory database
    # (data is lost on restart) so the site can be tried without installing MongoDB.
    MONGO_URL = os.getenv("MONGO_URL", "").strip()
    DB_NAME = os.getenv("DB_NAME", "shadivivah")
    USE_MOCK_DB = _bool(os.getenv("USE_MOCK_DB"), default=not MONGO_URL)

    # Auth
    JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_hex(32)
    JWT_SECRET_IS_TEMPORARY = not os.getenv("JWT_SECRET")
    JWT_HOURS = int(os.getenv("JWT_HOURS", "168"))

    # First admin account, created on first start
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@shadivivah.com").strip().lower()
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")

    # Browser origins allowed to call the API (comma separated)
    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]

    # Razorpay. Leave empty until the client's keys are ready.
    RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "").strip()
    RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    # Test payments activate a plan without charging anyone. Never enable in production.
    PAYMENT_TEST_MODE = _bool(os.getenv("PAYMENT_TEST_MODE"), default=USE_MOCK_DB)

    # Sample profiles (clearly tagged "Sample") so the site is not empty before launch
    SEED_SAMPLE_PROFILES = _bool(os.getenv("SEED_SAMPLE_PROFILES"), default=USE_MOCK_DB)

    # Trial mode only: password of the ready-made member login (demo@shadivivah.com), and whether the
    # login page shows the "Trial logins" helper. Hide it on any site that is reachable from the internet.
    DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "") or "Demo@12345"
    SHOW_TRIAL_LOGINS = _bool(os.getenv("SHOW_TRIAL_LOGINS"), default=USE_MOCK_DB) and USE_MOCK_DB

    MAX_PHOTO_BYTES = int(os.getenv("MAX_PHOTO_BYTES", str(3 * 1024 * 1024)))
    MAX_PHOTOS = int(os.getenv("MAX_PHOTOS", "6"))


settings = Settings()
