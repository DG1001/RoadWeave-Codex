import os
import tempfile
import pytest
from backend.app import create_app
from backend.extensions import db


@pytest.fixture()
def app():
    db_fd, db_path = tempfile.mkstemp()
    class TestConfig:
        TESTING = True
        SECRET_KEY = "test"
        JWT_SECRET_KEY = "jwt-test"
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{db_path}"
        SQLALCHEMY_TRACK_MODIFICATIONS = False
        ADMIN_USERNAME = "admin"
        ADMIN_PASSWORD = "admin_password"
        UPLOAD_FOLDER = tempfile.mkdtemp()

    app = create_app(TestConfig)
    yield app
    os.close(db_fd)
    os.remove(db_path)


@pytest.fixture()
def client(app):
    return app.test_client()


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json["status"] == "ok"


def test_admin_login_and_trip_flow(client):
    # login
    r = client.post("/api/admin/login", json={"username": "admin", "password": "admin_password"})
    assert r.status_code == 200
    token = r.json["token"]

    headers = {"Authorization": f"Bearer {token}"}

    # create trip
    r = client.post("/api/admin/trips", json={"name": "Test Trip"}, headers=headers)
    assert r.status_code == 201
    trip_id = r.json["id"]

    # add traveler
    r = client.post(
        f"/api/admin/trips/{trip_id}/travelers", json={"name": "Alice"}, headers=headers
    )
    assert r.status_code == 201
    traveler_token = r.json["token"]

    # traveler creates text entry
    r = client.post(
        f"/api/traveler/{traveler_token}/entries",
        json={"content_type": "text", "content": "Hello world", "latitude": 1.0, "longitude": 2.0},
    )
    assert r.status_code == 201

