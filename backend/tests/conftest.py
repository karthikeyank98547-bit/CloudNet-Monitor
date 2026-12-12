import pytest
from app import create_app
from app.models import db as _db


@pytest.fixture()
def app():
    test_app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            "SQLALCHEMY_ENGINE_OPTIONS": {},
            "SECRET_KEY": "test-secret-key-for-unit-suite-only",
            "JWT_SECRET_KEY": "test-jwt-secret-key-for-unit-suite-only",
            "ENABLE_BACKGROUND_WORKER": False,
            "ENABLE_ACTIVE_PROBES": True,
            "ALLOW_PRIVATE_NETWORK_PROBES": True,
            "ADMIN_BOOTSTRAP_PASSWORD": "",
        }
    )
    yield test_app
    with test_app.app_context():
        _db.session.remove()
        _db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def admin_headers(client):
    res = client.post(
        "/api/auth/setup-admin",
        json={
            "name": "Test Admin",
            "email": "admin@cloudnet-test.io",
            "password": "AdminPassword123!",
        },
    )
    assert res.status_code == 201
    token = res.get_json()["token"]
    return {"Authorization": f"Bearer {token}"}
