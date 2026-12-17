"""Idempotent demo student account seeder (100% student-chosen subjects start empty)."""

from datetime import datetime, timedelta, timezone
import bcrypt

from services.focus_service import AVATAR_IDS


def _hash_pw(password):
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def seed_demo_data(db):
    """Ensure demo student accounts exist with clean empty subjects for 100% customization."""
    now = datetime.now(timezone.utc)

    demo_students = [
        {
            "name": "Ananya Krishnan",
            "email": "ananya@studybuddy.in",
            "password_hash": _hash_pw("Student@123"),
            "role": "student",
            "education_level": "College / University (UG / PG)",
            "course_goal": "B.Sc Computer Science",
            "bio_motto": "Consistent 45-minute sprints beat all-night cramming.",
            "preferred_language": "en",
            "avatar_id": AVATAR_IDS[5],
            "display_alias": "Ananya Krishnan",
        },
        {
            "name": "Arjun Nair",
            "email": "arjun@studybuddy.in",
            "password_hash": _hash_pw("Student@123"),
            "role": "student",
            "education_level": "Competitive Exams (NEET / JEE / UPSC / etc.)",
            "course_goal": "GATE & Quantitative Prep",
            "bio_motto": "One solved problem set at a time.",
            "preferred_language": "en",
            "avatar_id": AVATAR_IDS[0],
            "display_alias": "Arjun Nair",
        },
    ]

    for item in demo_students:
        existing = db.users.find_one({"email": item["email"]})
        if not existing:
            user_doc = {
                "name": item["name"],
                "email": item["email"],
                "password_hash": item["password_hash"],
                "role": "student",
                "education_level": item["education_level"],
                "course_goal": item["course_goal"],
                "bio_motto": item["bio_motto"],
                "preferred_language": item["preferred_language"],
                "avatar_id": item["avatar_id"],
                "avatar_data_url": "",
                "alarm_prefs": {
                    "alarm_muted": False,
                    "alarm_tone": "chime",
                    "alarm_volume": 0.7,
                    "default_session_minutes": 45,
                },
                "created_at": now - timedelta(days=10),
            }
            res = db.users.insert_one(user_doc)
            user_doc["_id"] = res.inserted_id
            db.gamification_profiles.insert_one(
                {
                    "student_id": user_doc["_id"],
                    "education_level": item["education_level"],
                    "avatar_id": item["avatar_id"],
                    "avatar_data_url": "",
                    "display_alias": item["display_alias"],
                    "xp_total": 0,
                    "level": 1,
                    "level_name": "Rookie",
                    "current_streak": 0,
                    "longest_streak": 0,
                    "last_activity_date": None,
                    "earned_badges": [],
                    "updated_at": now,
                }
            )
