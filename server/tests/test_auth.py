from io import BytesIO
from tests.conftest import login_as


def test_register_and_login_any_education_track(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Muthu Kumar",
            "email": "muthu.cs@studybuddy.in",
            "password": "Password@123",
            "role": "student",
            "education_level": "College / University (UG / PG)",
            "course_goal": "B.Sc Computer Science",
            "preferred_language": "en",
        },
    )
    assert reg.status_code == 201
    data = reg.get_json()
    assert data["user"]["role"] == "student"
    assert data["user"]["education_level"] == "College / University (UG / PG)"
    assert data["user"]["course_goal"] == "B.Sc Computer Science"
    assert "password_hash" not in data["user"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    assert me.get_json()["user"]["email"] == "muthu.cs@studybuddy.in"


def test_teacher_registration_rejected_and_invalid_login_clear(client):
    resp = client.post(
        "/api/auth/register",
        json={
            "name": "Teacher User",
            "email": "teacher.nope@studybuddy.in",
            "password": "Password@123",
            "role": "teacher",
        },
    )
    assert resp.status_code == 400

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "ananya@studybuddy.in", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401
    assert bad_login.get_json()["message"] == "Invalid email or password."


def test_update_profile_alarm_prefs_and_upload_avatar(client):
    headers = login_as(client, "ananya@studybuddy.in", "Student@123")
    upd = client.patch(
        "/api/auth/profile",
        headers=headers,
        json={
            "name": "Ananya K",
            "education_level": "Competitive Exams (NEET / JEE / UPSC / etc.)",
            "course_goal": "GATE 2027",
            "bio_motto": "Focus first!",
            "avatar_id": "astro_cat",
            "clear_custom_avatar": True,
            "alarm_prefs": {"alarm_muted": True, "alarm_tone": "bell", "default_session_minutes": 30},
        },
    )
    assert upd.status_code == 200
    u = upd.get_json()["user"]
    assert u["name"] == "Ananya K"
    assert u["education_level"] == "Competitive Exams (NEET / JEE / UPSC / etc.)"
    assert u["course_goal"] == "GATE 2027"
    assert u["bio_motto"] == "Focus first!"
    assert u["avatar_id"] == "astro_cat"
    assert u["alarm_prefs"]["alarm_muted"] is True
    assert u["alarm_prefs"]["alarm_tone"] == "bell"
    assert u["alarm_prefs"]["default_session_minutes"] == 30

    # Custom PNG image upload via multipart/form-data
    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
    upload = client.post(
        "/api/auth/avatar",
        headers=headers,
        data={"avatar": (BytesIO(png_bytes), "me.png")},
        content_type="multipart/form-data",
    )
    assert upload.status_code == 200
    assert upload.get_json()["user"]["avatar_data_url"].startswith("data:image/png;base64,")
