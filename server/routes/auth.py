import base64
import bcrypt
from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, jwt_required
from pymongo.errors import DuplicateKeyError

from db import get_db
from services.focus_service import AVATAR_IDS, ensure_profile
from utils import current_user_id, serialize_doc, utc_now

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

VALID_LANGUAGES = {"en", "ta"}

EDUCATION_TRACKS = [
    "School (Class 1–12)",
    "College / University (UG / PG)",
    "Competitive Exams (NEET / JEE / UPSC / etc.)",
    "Self-Learner / Skill Course",
]

VALID_ALARM_TONES = {"chime", "bell", "pulse"}

DEFAULT_ALARM_PREFS = {
    "alarm_muted": False,
    "alarm_tone": "chime",
    "alarm_volume": 0.7,
    "default_session_minutes": 45,
}


def _normalize_alarm_prefs(raw):
    prefs = dict(DEFAULT_ALARM_PREFS)
    if isinstance(raw, dict):
        if "alarm_muted" in raw:
            prefs["alarm_muted"] = bool(raw["alarm_muted"])
        tone = str(raw.get("alarm_tone") or prefs["alarm_tone"]).strip().lower()
        if tone in VALID_ALARM_TONES:
            prefs["alarm_tone"] = tone
        try:
            vol = float(raw.get("alarm_volume", prefs["alarm_volume"]))
            prefs["alarm_volume"] = round(min(1.0, max(0.0, vol)), 2)
        except (TypeError, ValueError):
            pass
        try:
            mins = int(raw.get("default_session_minutes", prefs["default_session_minutes"]))
            prefs["default_session_minutes"] = min(240, max(5, mins))
        except (TypeError, ValueError):
            pass
    return prefs


def _sanitize_user(user_doc):
    data = serialize_doc(user_doc)
    if data:
        data.pop("password_hash", None)
        data.setdefault("education_level", EDUCATION_TRACKS[0])
        data.setdefault("course_goal", "")
        data.setdefault("bio_motto", "")
        data.setdefault("avatar_id", AVATAR_IDS[0])
        data.setdefault("avatar_data_url", "")
        data["alarm_prefs"] = _normalize_alarm_prefs(data.get("alarm_prefs"))
    return data


@auth_bp.post("/register")
def register():
    """Register a student account across any education level or learning track."""
    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password") or ""
    requested_role = (payload.get("role") or "student").strip().lower()
    preferred_language = (payload.get("preferred_language") or "en").strip().lower()
    education_level = (payload.get("education_level") or EDUCATION_TRACKS[0]).strip()
    course_goal = (payload.get("course_goal") or "").strip()[:100]
    bio_motto = (payload.get("bio_motto") or "").strip()[:160]

    if not name or not email or len(password) < 6:
        return (
            jsonify(
                {
                    "error": "Validation error",
                    "message": "Name, valid email, and password (min 6 chars) are required.",
                }
            ),
            400,
        )

    if requested_role != "student":
        return (
            jsonify(
                {
                    "error": "Validation error",
                    "message": "Study Buddy is a single-role student study planner.",
                }
            ),
            400,
        )

    if education_level not in EDUCATION_TRACKS:
        return (
            jsonify(
                {
                    "error": "Validation error",
                    "message": "Please select a valid Education Level / Track.",
                }
            ),
            400,
        )

    if preferred_language not in VALID_LANGUAGES:
        preferred_language = "en"

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    user_doc = {
        "name": name[:80],
        "email": email,
        "password_hash": password_hash,
        "role": "student",
        "education_level": education_level,
        "course_goal": course_goal,
        "bio_motto": bio_motto,
        "preferred_language": preferred_language,
        "avatar_id": AVATAR_IDS[0],
        "avatar_data_url": "",
        "alarm_prefs": dict(DEFAULT_ALARM_PREFS),
        "created_at": utc_now(),
    }

    db = get_db()
    try:
        result = db.users.insert_one(user_doc)
    except DuplicateKeyError:
        return jsonify({"error": "Conflict", "message": "An account with this email already exists."}), 409

    user_doc["_id"] = result.inserted_id
    profile = ensure_profile(db, user_doc)
    # Sync initial chosen avatar_id back onto user_doc
    db.users.update_one({"_id": result.inserted_id}, {"$set": {"avatar_id": profile["avatar_id"]}})
    user_doc["avatar_id"] = profile["avatar_id"]

    token = create_access_token(
        identity=str(result.inserted_id),
        additional_claims={"role": "student", "name": name},
    )
    return jsonify({"access_token": token, "user": _sanitize_user(user_doc)}), 201


@auth_bp.post("/login")
def login():
    """Authenticate a student account and return a JWT token."""
    payload = request.get_json(silent=True) or {}
    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Validation error", "message": "Email and password are required."}), 400

    db = get_db()
    user_doc = db.users.find_one({"email": email})
    if not user_doc or not bcrypt.checkpw(password.encode("utf-8"), user_doc["password_hash"].encode("utf-8")):
        return jsonify({"error": "Unauthorized", "message": "Invalid email or password."}), 401

    if user_doc.get("role") != "student":
        return jsonify({"error": "Forbidden", "message": "Only student planner accounts are supported."}), 403

    ensure_profile(db, user_doc)

    token = create_access_token(
        identity=str(user_doc["_id"]),
        additional_claims={"role": "student", "name": user_doc["name"]},
    )
    return jsonify({"access_token": token, "user": _sanitize_user(user_doc)}), 200


@auth_bp.get("/me")
@jwt_required()
def get_me():
    """Return the authenticated student's profile."""
    user_id = current_user_id()
    db = get_db()
    user_doc = db.users.find_one({"_id": user_id})
    if not user_doc:
        return jsonify({"error": "Not found", "message": "User not found."}), 404
    return jsonify({"user": _sanitize_user(user_doc)}), 200


@auth_bp.patch("/language")
@jwt_required()
def update_language():
    """Update the student's preferred UI language (en or ta)."""
    payload = request.get_json(silent=True) or {}
    lang = (payload.get("preferred_language") or "").strip().lower()
    if lang not in VALID_LANGUAGES:
        return jsonify({"error": "Validation error", "message": "Language must be 'en' or 'ta'."}), 400

    user_id = current_user_id()
    db = get_db()
    db.users.update_one({"_id": user_id}, {"$set": {"preferred_language": lang}})
    user_doc = db.users.find_one({"_id": user_id})
    return jsonify({"user": _sanitize_user(user_doc)}), 200


@auth_bp.get("/profile")
@jwt_required()
def get_student_profile():
    """Return combined student user details and focus profile."""
    student_id = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": student_id})
    if not student_doc:
        return jsonify({"error": "Not found", "message": "Student not found."}), 404
    profile = ensure_profile(db, student_doc)
    return jsonify({"user": _sanitize_user(student_doc), "profile": serialize_doc(profile)}), 200


@auth_bp.patch("/profile")
@jwt_required()
def update_student_profile():
    """Update display name, education level, course/goal, bio, avatar, language, and alarm prefs."""
    payload = request.get_json(silent=True) or {}
    student_id = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": student_id})
    if not student_doc:
        return jsonify({"error": "Not found", "message": "Student not found."}), 404

    ensure_profile(db, student_doc)
    profile_updates = {"updated_at": utc_now()}
    user_updates = {}

    if "name" in payload:
        name = str(payload["name"]).strip()[:80]
        if not name:
            return jsonify({"error": "Validation error", "message": "Display name cannot be empty."}), 400
        user_updates["name"] = name
        profile_updates["display_alias"] = name[:24]

    if "display_alias" in payload:
        alias = str(payload["display_alias"]).strip()[:24]
        if not alias:
            return jsonify({"error": "Validation error", "message": "Display alias cannot be empty."}), 400
        profile_updates["display_alias"] = alias

    if "education_level" in payload:
        track = str(payload["education_level"]).strip()
        if track not in EDUCATION_TRACKS:
            return jsonify({"error": "Validation error", "message": "Invalid education level selected."}), 400
        user_updates["education_level"] = track
        profile_updates["education_level"] = track

    if "course_goal" in payload:
        user_updates["course_goal"] = str(payload["course_goal"] or "").strip()[:100]

    if "bio_motto" in payload:
        user_updates["bio_motto"] = str(payload["bio_motto"] or "").strip()[:160]

    if "avatar_id" in payload:
        avatar_id = str(payload["avatar_id"]).strip()
        if avatar_id not in AVATAR_IDS:
            return jsonify({"error": "Validation error", "message": "Invalid preset avatar selection."}), 400
        profile_updates["avatar_id"] = avatar_id
        user_updates["avatar_id"] = avatar_id
        if payload.get("clear_custom_avatar"):
            profile_updates["avatar_data_url"] = ""
            user_updates["avatar_data_url"] = ""

    if "avatar_data_url" in payload:
        data_url = str(payload["avatar_data_url"] or "").strip()
        if data_url:
            if not data_url.startswith("data:image/"):
                return jsonify({"error": "Validation error", "message": "Avatar must be a valid image."}), 400
            if len(data_url) > 2_000_000:
                return jsonify({"error": "Validation error", "message": "Avatar image is too large (max ~1.5 MB)."}), 400
        profile_updates["avatar_data_url"] = data_url
        user_updates["avatar_data_url"] = data_url

    if "preferred_language" in payload:
        lang = str(payload["preferred_language"]).strip().lower()
        if lang in VALID_LANGUAGES:
            user_updates["preferred_language"] = lang

    if "alarm_prefs" in payload and isinstance(payload["alarm_prefs"], dict):
        merged = {**_normalize_alarm_prefs(student_doc.get("alarm_prefs")), **payload["alarm_prefs"]}
        user_updates["alarm_prefs"] = _normalize_alarm_prefs(merged)

    if user_updates:
        db.users.update_one({"_id": student_id}, {"$set": user_updates})

    db.gamification_profiles.update_one({"student_id": student_id}, {"$set": profile_updates})
    profile = db.gamification_profiles.find_one({"student_id": student_id})
    user_doc = db.users.find_one({"_id": student_id})
    return jsonify({"user": _sanitize_user(user_doc), "profile": serialize_doc(profile)}), 200


@auth_bp.post("/avatar")
@jwt_required()
def upload_custom_avatar():
    """Upload a custom JPG/PNG/WebP avatar file (stored as base64 data URL) or pick a preset."""
    student_id = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": student_id})
    if not student_doc:
        return jsonify({"error": "Not found", "message": "Student not found."}), 404

    ensure_profile(db, student_doc)

    if "avatar" in request.files:
        file_obj = request.files["avatar"]
        mime = (file_obj.mimetype or "").lower()
        if mime not in {"image/jpeg", "image/jpg", "image/png", "image/webp"}:
            return (
                jsonify({"error": "Validation error", "message": "Please upload a JPG, PNG, or WebP image."}),
                400,
            )
        raw = file_obj.read()
        if not raw:
            return jsonify({"error": "Validation error", "message": "Uploaded image is empty."}), 400
        if len(raw) > 1_500_000:
            return jsonify({"error": "Validation error", "message": "Image exceeds 1.5 MB limit."}), 400
        encoded = base64.b64encode(raw).decode("ascii")
        data_url = f"data:{mime};base64,{encoded}"
        db.users.update_one({"_id": student_id}, {"$set": {"avatar_data_url": data_url}})
        db.gamification_profiles.update_one(
            {"student_id": student_id},
            {"$set": {"avatar_data_url": data_url, "updated_at": utc_now()}},
        )
    else:
        payload = request.get_json(silent=True) or {}
        avatar_id = str(payload.get("avatar_id") or "").strip()
        if avatar_id not in AVATAR_IDS:
            return jsonify({"error": "Validation error", "message": "Provide an image file or valid avatar_id."}), 400
        db.users.update_one(
            {"_id": student_id},
            {"$set": {"avatar_id": avatar_id, "avatar_data_url": ""}},
        )
        db.gamification_profiles.update_one(
            {"student_id": student_id},
            {"$set": {"avatar_id": avatar_id, "avatar_data_url": "", "updated_at": utc_now()}},
        )

    profile = db.gamification_profiles.find_one({"student_id": student_id})
    user_doc = db.users.find_one({"_id": student_id})
    return jsonify({"user": _sanitize_user(user_doc), "profile": serialize_doc(profile)}), 200
