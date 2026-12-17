from flask import Blueprint, jsonify, request

from db import get_db
from routes.auth import DEFAULT_ALARM_PREFS, EDUCATION_TRACKS, _normalize_alarm_prefs
from routes.study_plan import _decorate_plan, _load_subject_meta
from routes.timetable import analyze_timetable
from services.focus_service import (
    XP_POMODORO,
    award_xp,
    compute_level,
    enrich_badges,
    ensure_profile,
    evaluate_and_unlock_badges,
    get_today_activity,
    today_str,
)
from utils import current_user_id, require_role, serialize_doc, utc_now

focus_bp = Blueprint("focus", __name__, url_prefix="/api/focus")

VALID_PLANTS = {"sunflower", "lotus", "cactus", "fern", "bonsai"}
VALID_GAMES = {"2048", "mini_sudoku", "color_match", "pattern_echo"}


@focus_bp.get("/overview")
@require_role("student")
def focus_overview():
    """Return XP, level progression, streak, badges, Focus Garden, Break Zone lock state, and home summary."""
    sid = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": sid})
    if not student_doc:
        return jsonify({"error": "Not found", "message": "Student not found."}), 404

    profile = ensure_profile(db, student_doc)
    evaluate_and_unlock_badges(db, profile)
    profile = db.gamification_profiles.find_one({"student_id": sid})

    ref_today = request.args.get("today") or today_str()
    today_activity = get_today_activity(db, sid, ref_today)
    garden = list(db.focus_garden.find({"student_id": sid}).sort("completed_at", -1).limit(30))
    scores_docs = list(db.game_scores.find({"student_id": sid}))
    high_scores = {doc["game_id"]: int(doc.get("best_score", 0)) for doc in scores_docs}

    slots = list(db.timetable_slots.find({"student_id": sid}))
    tt = analyze_timetable(
        slots,
        local_day=request.args.get("local_day"),
        local_time=request.args.get("local_time"),
    )
    notes = list(db.notes.find({"student_id": sid}))
    pending_notes_count = sum(1 for n in notes if n.get("status") != "done")
    urgent_notes_count = sum(1 for n in notes if n.get("status") != "done" and n.get("priority") == "urgent")
    notes_done_count = sum(1 for n in notes if n.get("status") == "done")
    subjects = list(db.subjects.find({"student_id": sid}).sort("name", 1))
    subject_meta = _load_subject_meta(db, sid)

    plan = db.study_plans.find_one({"student_id": sid}, sort=[("updated_at", -1)])
    decorated_plan = _decorate_plan(plan, ref_today, subject_meta)
    today_plan_tasks = decorated_plan["summary"]["today_tasks"] if decorated_plan else []
    plan_done_count = decorated_plan["summary"]["completed_tasks"] if decorated_plan else 0

    level_info = compute_level(profile.get("xp_total", 0))

    return jsonify(
        {
            "subjects": serialize_doc(subjects),
            "subjects_count": len(subjects),
            "tasks_completed_count": notes_done_count + plan_done_count + len(garden),
            "profile": {
                "avatar_id": student_doc.get("avatar_id") or profile.get("avatar_id", "scholar_owl"),
                "avatar_data_url": student_doc.get("avatar_data_url") or profile.get("avatar_data_url", ""),
                "display_alias": student_doc.get("name") or profile.get("display_alias", "Learner"),
                "education_level": student_doc.get("education_level") or EDUCATION_TRACKS[0],
                "course_goal": student_doc.get("course_goal") or "",
                "bio_motto": student_doc.get("bio_motto") or "",
                "alarm_prefs": _normalize_alarm_prefs(student_doc.get("alarm_prefs") or DEFAULT_ALARM_PREFS),
                "current_streak": int(profile.get("current_streak", 0)),
                "longest_streak": int(profile.get("longest_streak", 0)),
                "last_activity_date": profile.get("last_activity_date"),
                **level_info,
            },
            "badges": enrich_badges(profile.get("earned_badges")),
            "focus_garden": serialize_doc(garden),
            "today_activity": today_activity,
            "break_zone_unlocked": today_activity["break_zone_unlocked"],
            "game_high_scores": high_scores,
            "dashboard_summary": {
                "today_day": tt["today_day"],
                "today_slots": tt["today_slots"],
                "next_upcoming_slot": tt["next_upcoming_slot"],
                "in_progress_slot": tt["in_progress_slot"],
                "pending_notes_count": pending_notes_count,
                "urgent_notes_count": urgent_notes_count,
                "today_plan_tasks": today_plan_tasks,
                "active_plan_goal": decorated_plan.get("goal_title") if decorated_plan else None,
            },
        }
    ), 200


@focus_bp.post("/pomodoro/complete")
@require_role("student")
def complete_pomodoro():
    """Save a grown virtual plant to Focus Garden, award XP, and unlock Break Zone."""
    sid = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": sid})
    if not student_doc:
        return jsonify({"error": "Not found", "message": "Student not found."}), 404

    payload = request.get_json(silent=True) or {}
    try:
        duration_minutes = max(1, min(90, int(payload.get("duration_minutes", 25))))
    except (TypeError, ValueError):
        duration_minutes = 25

    plant_type = (payload.get("plant_type") or "sunflower").strip().lower()
    if plant_type not in VALID_PLANTS:
        plant_type = "sunflower"

    subject = (payload.get("subject") or "Focus Session").strip()[:60]
    focus_note = (payload.get("focus_note") or "").strip()[:100]

    plant_doc = {
        "student_id": sid,
        "plant_type": plant_type,
        "subject": subject,
        "duration_minutes": duration_minutes,
        "focus_note": focus_note,
        "completed_at": utc_now(),
    }
    res = db.focus_garden.insert_one(plant_doc)
    plant_doc["_id"] = res.inserted_id

    reward = award_xp(
        db,
        student_doc,
        XP_POMODORO,
        action_type="pomodoro",
        activity_date=payload.get("activity_date") or today_str(),
    )
    return jsonify({"plant": serialize_doc(plant_doc), "reward": reward}), 201


@focus_bp.post("/games/highscore")
@require_role("student")
def submit_game_highscore():
    """Persist best score for 2048, Mini Sudoku, Color Match, or Pattern Echo."""
    payload = request.get_json(silent=True) or {}
    game_id = (payload.get("game_id") or "").strip()
    if game_id not in VALID_GAMES:
        return jsonify({"error": "Validation error", "message": "Unknown mini-game id."}), 400

    try:
        score = max(0, int(payload.get("score", 0)))
    except (TypeError, ValueError):
        return jsonify({"error": "Validation error", "message": "Score must be an integer."}), 400

    sid = current_user_id()
    db = get_db()
    existing = db.game_scores.find_one({"student_id": sid, "game_id": game_id})
    prev_best = int(existing.get("best_score", 0)) if existing else 0
    is_new_best = score > prev_best
    best = max(prev_best, score)

    db.game_scores.update_one(
        {"student_id": sid, "game_id": game_id},
        {"$set": {"best_score": best, "last_score": score, "updated_at": utc_now()}},
        upsert=True,
    )
    return jsonify({"game_id": game_id, "best_score": best, "is_new_best": is_new_best}), 200


@focus_bp.post("/games/reward")
@require_role("student")
def reward_game_completion():
    """Save best score and award bonus XP after completing a Break Zone mind game."""
    payload = request.get_json(silent=True) or {}
    game_id = (payload.get("game_id") or "").strip()
    if game_id not in VALID_GAMES:
        return jsonify({"error": "Validation error", "message": "Unknown mini-game id."}), 400

    try:
        score = max(0, int(payload.get("score", 0)))
        xp_amount = min(30, max(5, int(payload.get("xp_amount", 15))))
    except (TypeError, ValueError):
        return jsonify({"error": "Validation error", "message": "Score and XP must be integers."}), 400

    sid = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": sid})
    if not student_doc:
        return jsonify({"error": "Not found", "message": "Student not found."}), 404

    existing = db.game_scores.find_one({"student_id": sid, "game_id": game_id})
    prev_best = int(existing.get("best_score", 0)) if existing else 0
    best = max(prev_best, score)

    db.game_scores.update_one(
        {"student_id": sid, "game_id": game_id},
        {"$set": {"best_score": best, "last_score": score, "updated_at": utc_now()}},
        upsert=True,
    )

    reward = award_xp(
        db,
        student_doc,
        xp_amount,
        action_type="game",
        activity_date=payload.get("activity_date") or today_str(),
        count_break_unlock=False,
    )
    return jsonify(
        {
            "game_id": game_id,
            "best_score": best,
            "is_new_best": score > prev_best,
            "reward": reward,
        }
    ), 200
