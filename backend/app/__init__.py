from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from .config import Config
from .models import db
from .routes import api_bp
from .seed import seed_database_if_empty


def create_app(config_override: dict | None = None) -> Flask:
    load_dotenv()

    app = Flask(__name__)
    app.config.from_object(Config)
    if config_override:
        app.config.update(config_override)

    # Strict CORS origin allowlist (never wildcard '*' on authenticated endpoints)
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ALLOWED_ORIGINS"]}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    db.init_app(app)
    app.register_blueprint(api_bp)

    with app.app_context():
        db.create_all()
        seed_database_if_empty()

    return app
