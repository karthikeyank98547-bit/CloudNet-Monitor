import logging
from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from flask_migrate import Migrate
from .auth import bcrypt, jwt
from .config import Config
from .models import db
from .monitoring.worker import start_background_worker
from .routes import api_bp
from .seed import seed_database_if_empty

migrate = Migrate()


def create_app(config_override: dict | None = None) -> Flask:
    load_dotenv()

    app = Flask(__name__)
    app.config.from_object(Config)
    if config_override:
        app.config.update(config_override)

    logging.basicConfig(
        level=getattr(logging, app.config.get("LOG_LEVEL", "INFO"), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    # Strict CORS origin allowlist (never wildcard '*' on authenticated endpoints)
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ALLOWED_ORIGINS"]}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    db.init_app(app)
    migrate.init_app(app, db)
    bcrypt.init_app(app)
    jwt.init_app(app)

    @jwt.unauthorized_loader
    def _jwt_missing(_reason: str):
        return jsonify({"error": "Authentication required."}), 401

    @jwt.invalid_token_loader
    def _jwt_invalid(_reason: str):
        return jsonify({"error": "Invalid or malformed access token."}), 401

    @jwt.expired_token_loader
    def _jwt_expired(_jwt_header, _jwt_payload):
        return jsonify({"error": "Access token has expired."}), 401

    @app.errorhandler(404)
    def _not_found(_err):
        return jsonify({"error": "Requested resource was not found."}), 404

    @app.errorhandler(405)
    def _method_not_allowed(_err):
        return jsonify({"error": "HTTP method is not allowed for this endpoint."}), 405

    @app.errorhandler(500)
    def _internal_error(_err):
        db.session.rollback()
        return jsonify({"error": "Internal server error."}), 500

    app.register_blueprint(api_bp)

    with app.app_context():
        db.create_all()
        seed_database_if_empty()

    start_background_worker(app)
    return app
