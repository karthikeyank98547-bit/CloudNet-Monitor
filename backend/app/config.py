import os
import secrets
from datetime import timedelta


def _parse_origins(raw: str) -> list[str]:
    items = [o.strip() for o in raw.split(",") if o.strip()]
    return items or ["http://localhost:3000"]


class Config:
    """Server-side configuration loaded strictly from environment variables."""

    APP_ENV: str = os.environ.get("FLASK_ENV", "production")
    PORT: int = int(os.environ.get("FLASK_PORT", "5000"))
    LOG_LEVEL: str = os.environ.get("LOG_LEVEL", "INFO").upper()

    # Ephemeral cryptographic fallback prevents hardcoded predictable secrets in source
    SECRET_KEY: str = os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32)
    JWT_SECRET_KEY: str = os.environ.get("JWT_SECRET_KEY") or secrets.token_hex(32)
    JWT_ACCESS_TOKEN_EXPIRES: timedelta = timedelta(
        hours=int(os.environ.get("JWT_EXPIRES_HOURS", "12"))
    )
    JWT_TOKEN_LOCATION: list[str] = ["headers"]

    SQLALCHEMY_DATABASE_URI: str = os.environ.get(
        "DATABASE_URL",
        "sqlite:///cloudnet_dev.db",
    )
    SQLALCHEMY_TRACK_MODIFICATIONS: bool = False
    SQLALCHEMY_ENGINE_OPTIONS: dict = {
        "pool_pre_ping": True,
    }

    CORS_ALLOWED_ORIGINS: list[str] = _parse_origins(
        os.environ.get("CORS_ALLOWED_ORIGINS", "http://localhost:3000")
    )

    # Optional non-secret monitoring & AWS scope configuration
    AWS_REGION: str = os.environ.get("AWS_REGION", "us-east-1")
    CLOUDWATCH_NAMESPACE: str = os.environ.get(
        "CLOUDWATCH_NAMESPACE", "CloudNet/Infrastructure"
    )
    S3_TELEMETRY_BUCKET: str = os.environ.get(
        "S3_TELEMETRY_BUCKET", "cloudnet-telemetry-archive-prod"
    )
    IAM_ROLE_ARN: str = os.environ.get(
        "AWS_IAM_ROLE_ARN", "arn:aws:iam::role/CloudNetReadOnlyMonitor"
    )

    # Safe probing & background worker guardrails
    ENABLE_ACTIVE_PROBES: bool = (
        os.environ.get("ENABLE_ACTIVE_PROBES", "true").lower() == "true"
    )
    ENABLE_BACKGROUND_WORKER: bool = (
        os.environ.get("ENABLE_BACKGROUND_WORKER", "false").lower() == "true"
    )
    ALLOW_PRIVATE_NETWORK_PROBES: bool = (
        os.environ.get("ALLOW_PRIVATE_NETWORK_PROBES", "true").lower() == "true"
    )
    PROBE_TIMEOUT_SEC: float = float(os.environ.get("PROBE_TIMEOUT_SEC", "1.5"))

    # Optional bootstrap admin email (password never hardcoded)
    ADMIN_EMAIL: str = os.environ.get("ADMIN_EMAIL", "m.vance@cloudnet-noc.io")
    ADMIN_BOOTSTRAP_PASSWORD: str = os.environ.get("ADMIN_BOOTSTRAP_PASSWORD", "")
