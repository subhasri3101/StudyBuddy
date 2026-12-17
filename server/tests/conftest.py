import sys
from pathlib import Path
import mongomock
import pytest

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from app import create_app


@pytest.fixture
def client(tmp_path):
    mock_client = mongomock.MongoClient()
    app = create_app(
        test_config={
            "TESTING": True,
            "MONGO_DB_NAME": "studybuddy_test",
            "JWT_SECRET_KEY": "test-secret-key-at-least-32-bytes-long",
            "UPLOAD_FOLDER": str(tmp_path / "uploads"),
        },
        mock_client=mock_client,
        auto_seed=True,
    )
    with app.test_client() as test_client:
        yield test_client


def login_as(client, email, password):
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.get_json()
    token = resp.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
