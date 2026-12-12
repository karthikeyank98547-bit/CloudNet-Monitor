from functools import wraps
from flask import g, jsonify
from flask_bcrypt import Bcrypt
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    get_jwt_identity,
    verify_jwt_in_request,
)
from .models import User

bcrypt = Bcrypt()
jwt = JWTManager()


def hash_password(raw_password: str) -> str:
    return bcrypt.generate_password_hash(raw_password).decode("utf-8")


def verify_password(password_hash: str, raw_password: str) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.check_password_hash(password_hash, raw_password)
    except ValueError:
        return False


def issue_access_token(user: User) -> str:
    additional_claims = {
        "email": user.email,
        "name": user.name,
        "role": user.role,
    }
    return create_access_token(identity=user.id, additional_claims=additional_claims)


def get_current_user() -> User | None:
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        if not identity:
            return None
        return User.query.get(identity)
    except Exception:
        return None


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            verify_jwt_in_request()
        except Exception:
            return jsonify({"error": "Authentication required."}), 401

        identity = get_jwt_identity()
        user = User.query.get(identity) if identity else None
        if user is None or not user.is_active:
            return jsonify({"error": "Invalid or inactive user session."}), 401
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def require_roles(*allowed_roles: str):
    """Restrict route execution to users holding one of the permitted RBAC roles."""

    def decorator(fn):
        @wraps(fn)
        @require_auth
        def wrapper(*args, **kwargs):
            user: User = g.current_user
            if user.role not in allowed_roles:
                return (
                    jsonify(
                        {
                            "error": "Forbidden: insufficient role permissions.",
                            "requiredRoles": list(allowed_roles),
                        }
                    ),
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator
