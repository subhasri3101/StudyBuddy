from datetime import datetime, timedelta, timezone
from uuid import uuid4
from flask import Blueprint, jsonify, request

from db import get_db
from routes.auth import DEFAULT_ALARM_PREFS, _normalize_alarm_prefs
from services.focus_service import (
    XP_DAILY_SWEEP,
    XP_PLAN_SLOT_DONE,
    award_xp,
    today_str,
)
from utils import current_user_id, require_role, serialize_doc, utc_now

study_plan_bp = Blueprint("study_plan", __name__, url_prefix="/api/study-plan")

DIFFICULTY_WEIGHTS = {"Easy": 1, "Medium": 2, "Hard": 3}


def _parse_date(date_str):
    try:
        return datetime.strptime((date_str or "").strip(), "%Y-%m-%d").date()
    except ValueError:
        return None


def _load_subject_meta(db, student_id):
    docs = list(db.subjects.find({"student_id": student_id}))
    meta = {}
    for d in docs:
        key = (d.get("name") or "").strip().lower()
        if key:
            meta[key] = {
                "subject_id": str(d["_id"]),
                "subject_color": d.get("color") or "#2563EB",
                "subject_icon": d.get("icon") or "📚",
            }
    return meta


def _decorate_plan(plan_doc, ref_date_str=None, subject_meta=None):
    if not plan_doc:
        return None
    data = serialize_doc(plan_doc)
    today_key = ref_date_str if _parse_date(ref_date_str) else today_str()
    tasks = data.get("tasks") or []
    meta_map = subject_meta or {}

    seen_ids = set()
    clean_tasks = []
    days_map = {}

    for task in tasks:
        tid = task.get("id")
        if not tid or tid in seen_ids:
            continue
        if not _parse_date(task.get("date")):
            continue
        seen_ids.add(tid)

        if "time_limit_minutes" not in task or not task["time_limit_minutes"]:
            task["time_limit_minutes"] = int(task.get("duration_minutes") or 45)

        subj_key = (task.get("subject") or "").strip().lower()
        if subj_key in meta_map:
            task["subject_id"] = meta_map[subj_key]["subject_id"]
            task["subject_color"] = meta_map[subj_key]["subject_color"]
            task["subject_icon"] = meta_map[subj_key]["subject_icon"]
        else:
            task.setdefault("subject_color", "#2563EB")
            task.setdefault("subject_icon", "📚")

        clean_tasks.append(task)
        days_map.setdefault(task["date"], []).append(task)

    days_summary = []
    today_days = []
    upcoming_days = []
    completed_days = []

    for d in sorted(days_map.keys()):
        day_tasks = days_map[d]
        if not day_tasks:
            continue
        done_count = sum(1 for t in day_tasks if t.get("status") == "done")
        all_done = done_count == len(day_tasks)
        dt = _parse_date(d)
        day_entry = {
            "date": d,
            "weekday": dt.strftime("%A") if dt else "",
            "label": dt.strftime("%a, %d %b") if dt else d,
            "is_today": d == today_key,
            "is_past": d < today_key,
            "is_completed": all_done,
            "is_revision_day": all(t.get("is_revision") for t in day_tasks),
            "total_tasks": len(day_tasks),
            "done_tasks": done_count,
            "total_minutes": sum(int(t.get("duration_minutes", 45)) for t in day_tasks),
            "tasks": day_tasks,
        }
        days_summary.append(day_entry)
        if all_done:
            completed_days.append(day_entry)
        elif d <= today_key:
            today_days.append(day_entry)
        else:
            upcoming_days.append(day_entry)

    total_tasks = len(clean_tasks)
    completed_tasks = sum(1 for t in clean_tasks if t.get("status") == "done")
    missed_tasks = [t for t in clean_tasks if t.get("status") != "done" and t.get("date", "") < today_key]
    today_tasks = days_map.get(today_key, [])

    data["tasks"] = clean_tasks
    data["days"] = days_summary
    data["grouped_days"] = {
        "today": today_days,
        "upcoming": upcoming_days,
        "completed": completed_days,
    }
    data["summary"] = {
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "completion_percent": round((completed_tasks / total_tasks) * 100) if total_tasks else 0,
        "missed_tasks_count": len(missed_tasks),
        "today_tasks": today_tasks,
        "today_all_done": bool(today_tasks) and all(t.get("status") == "done" for t in today_tasks),
    }
    return data


def _generate_tasks_schedule(
    start_date,
    exam_date,
    subjects,
    weekday_hours,
    weekend_hours,
    default_limit_minutes=45,
    subject_meta=None,
):
    """Build weighted day-by-day checklist reserving the last 1-2 days for revision."""
    total_days = min(90, max(1, (exam_date - start_date).days + 1))
    dates = [start_date + timedelta(days=i) for i in range(total_days)]
    meta_map = subject_meta or {}

    if total_days >= 5:
        revision_count = 2
    elif total_days >= 3:
        revision_count = 1
    else:
        revision_count = 0

    study_dates = dates[: total_days - revision_count] if revision_count else dates
    revision_dates = dates[total_days - revision_count :] if revision_count else []

    weighted_topics = []
    for item in subjects:
        subj = item["subject"]
        diff = item["difficulty"]
        weight = DIFFICULTY_WEIGHTS.get(diff, 2)
        chapters = item["chapters"] or [f"{subj} Core Topics"]
        custom_limit = item.get("time_limit_minutes")

        reps = weight
        for r in range(reps):
            ch_idx = r % len(chapters)
            chapter_name = chapters[ch_idx]
            phase_tag = (
                "Deep Practice & Problem Solving"
                if r == 0 and diff == "Hard"
                else ("Active Recall & Exercises" if r == 1 else "Concept Review & Notes")
            )
            weighted_topics.append(
                {
                    "subject": subj,
                    "chapter": chapter_name,
                    "difficulty": diff,
                    "weight": weight,
                    "custom_limit": custom_limit,
                    "title": f"{subj}: {chapter_name} ({phase_tag})",
                }
            )
        for extra_idx in range(reps, len(chapters)):
            weighted_topics.append(
                {
                    "subject": subj,
                    "chapter": chapters[extra_idx],
                    "difficulty": diff,
                    "weight": weight,
                    "custom_limit": custom_limit,
                    "title": f"{subj}: {chapters[extra_idx]} (Concept & Practice)",
                }
            )

    weighted_topics.sort(key=lambda t: (-t["weight"], t["subject"]))
    tasks = []
    topic_cursor = 0

    for d in study_dates:
        is_weekend = d.weekday() >= 5
        day_hours = weekend_hours if is_weekend else weekday_hours
        budget_mins = max(30, int(round(day_hours * 60)))
        remaining = budget_mins
        slot_idx = 0

        while remaining >= 30 and slot_idx < 6:
            topic = weighted_topics[topic_cursor % len(weighted_topics)]
            topic_cursor += 1
            base_block = 60 if topic["difficulty"] == "Hard" else (45 if topic["difficulty"] == "Medium" else 35)
            dur = min(remaining, base_block)
            if remaining - dur < 25:
                dur = remaining
            time_limit = (
                int(topic["custom_limit"])
                if topic.get("custom_limit")
                else int(min(dur, default_limit_minutes) if default_limit_minutes else dur)
            )
            meta = meta_map.get(topic["subject"].strip().lower(), {})
            tasks.append(
                {
                    "id": uuid4().hex[:12],
                    "date": d.strftime("%Y-%m-%d"),
                    "subject": topic["subject"],
                    "subject_id": meta.get("subject_id", ""),
                    "subject_color": meta.get("subject_color", "#2563EB"),
                    "subject_icon": meta.get("subject_icon", "📚"),
                    "chapter": topic["chapter"],
                    "difficulty": topic["difficulty"],
                    "title": topic["title"],
                    "duration_minutes": int(dur),
                    "time_limit_minutes": max(1, min(480, time_limit)),
                    "is_revision": False,
                    "status": "pending",
                    "xp_awarded": False,
                }
            )
            remaining -= dur
            slot_idx += 1

    if revision_dates:
        ordered_subjects = sorted(
            subjects, key=lambda s: -DIFFICULTY_WEIGHTS.get(s["difficulty"], 2)
        )
        for day_i, rev_date in enumerate(revision_dates):
            is_weekend = rev_date.weekday() >= 5
            day_hours = weekend_hours if is_weekend else weekday_hours
            budget_mins = max(45, int(round(day_hours * 60)))
            per_subj = max(30, budget_mins // max(1, len(ordered_subjects)))
            rev_label = "Final Mock & Formula Revision" if day_i == len(revision_dates) - 1 else "Full Topic Revision"
            for subj_item in ordered_subjects:
                chapters_preview = ", ".join(subj_item["chapters"][:2]) or "All Topics"
                meta = meta_map.get(subj_item["subject"].strip().lower(), {})
                tasks.append(
                    {
                        "id": uuid4().hex[:12],
                        "date": rev_date.strftime("%Y-%m-%d"),
                        "subject": subj_item["subject"],
                        "subject_id": meta.get("subject_id", ""),
                        "subject_color": meta.get("subject_color", "#2563EB"),
                        "subject_icon": meta.get("subject_icon", "📚"),
                        "chapter": chapters_preview,
                        "difficulty": subj_item["difficulty"],
                        "title": f"{subj_item['subject']}: {rev_label} ({chapters_preview})",
                        "duration_minutes": int(per_subj),
                        "time_limit_minutes": int(per_subj),
                        "is_revision": True,
                        "status": "pending",
                        "xp_awarded": False,
                    }
                )
    elif total_days <= 2 and subjects:
        meta = meta_map.get(subjects[0]["subject"].strip().lower(), {})
        tasks.append(
            {
                "id": uuid4().hex[:12],
                "date": exam_date.strftime("%Y-%m-%d"),
                "subject": subjects[0]["subject"],
                "subject_id": meta.get("subject_id", ""),
                "subject_color": meta.get("subject_color", "#2563EB"),
                "subject_icon": meta.get("subject_icon", "📚"),
                "chapter": "Formula & Mistake Checklist",
                "difficulty": "Medium",
                "title": f"{subjects[0]['subject']}: Final Quick Formula & Key-Point Revision",
                "duration_minutes": 45,
                "time_limit_minutes": 45,
                "is_revision": True,
                "status": "pending",
                "xp_awarded": False,
            }
        )

    return tasks


@study_plan_bp.get("")
@require_role("student")
def get_active_plan():
    """Return the student's active generated study plan."""
    sid = current_user_id()
    db = get_db()
    plan = db.study_plans.find_one({"student_id": sid}, sort=[("updated_at", -1)])
    ref_date = request.args.get("today")
    meta = _load_subject_meta(db, sid)
    return jsonify({"plan": _decorate_plan(plan, ref_date, meta)}), 200


@study_plan_bp.post("/generate")
@require_role("student")
def generate_plan():
    """Generate a personalized day-by-day study checklist weighted by subject difficulty."""
    payload = request.get_json(silent=True) or {}
    goal_title = (payload.get("goal_title") or "Study Preparation Plan").strip()[:100]
    education_level = (payload.get("education_level") or "").strip()[:80]
    course_goal = (payload.get("course_goal") or "").strip()[:100]
    exam_date = _parse_date(payload.get("exam_date"))
    start_date = _parse_date(payload.get("start_date")) or datetime.now(timezone.utc).date()

    if not exam_date:
        return jsonify({"error": "Validation error", "message": "Please choose a valid target/exam date."}), 400
    if exam_date < start_date:
        return jsonify({"error": "Validation error", "message": "Target/exam date must be today or in the future."}), 400

    try:
        weekday_hours = float(payload.get("weekday_hours", 0))
        weekend_hours = float(payload.get("weekend_hours", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Validation error", "message": "Study hours must be valid numbers."}), 400

    if weekday_hours <= 0 or weekend_hours <= 0:
        return jsonify({"error": "Validation error", "message": "Weekday and weekend study hours must be greater than 0."}), 400

    weekday_hours = min(12.0, weekday_hours)
    weekend_hours = min(14.0, weekend_hours)

    raw_subjects = payload.get("subjects") or []
    clean_subjects = []
    for entry in raw_subjects:
        if not isinstance(entry, dict):
            continue
        subj = (entry.get("subject") or "").strip()[:60]
        if not subj:
            continue
        diff = (entry.get("difficulty") or "Medium").strip().title()
        if diff not in DIFFICULTY_WEIGHTS:
            diff = "Medium"
        raw_ch = entry.get("chapters") or ""
        if isinstance(raw_ch, list):
            chapters = [str(c).strip() for c in raw_ch if str(c).strip()]
        else:
            chapters = [c.strip() for c in str(raw_ch).split(",") if c.strip()]
        if not chapters:
            return (
                jsonify(
                    {
                        "error": "Validation error",
                        "message": f'Please enter at least one chapter or topic for "{subj}".',
                    }
                ),
                400,
            )
        custom_limit = None
        if entry.get("time_limit_minutes") not in (None, ""):
            try:
                custom_limit = max(1, min(480, int(entry["time_limit_minutes"])))
            except (TypeError, ValueError):
                custom_limit = None
        clean_subjects.append(
            {
                "subject": subj,
                "chapters": chapters,
                "difficulty": diff,
                "time_limit_minutes": custom_limit,
            }
        )

    if not clean_subjects:
        return jsonify({"error": "Validation error", "message": "Add at least one subject to generate a plan."}), 400

    sid = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": sid}) or {}
    alarm_prefs = _normalize_alarm_prefs(student_doc.get("alarm_prefs") or DEFAULT_ALARM_PREFS)
    subject_meta = _load_subject_meta(db, sid)

    tasks = _generate_tasks_schedule(
        start_date,
        exam_date,
        clean_subjects,
        weekday_hours,
        weekend_hours,
        default_limit_minutes=alarm_prefs["default_session_minutes"],
        subject_meta=subject_meta,
    )
    now = utc_now()

    plan_doc = {
        "student_id": sid,
        "goal_title": goal_title,
        "education_level": education_level,
        "course_goal": course_goal,
        "start_date": start_date.strftime("%Y-%m-%d"),
        "exam_date": exam_date.strftime("%Y-%m-%d"),
        "weekday_hours": weekday_hours,
        "weekend_hours": weekend_hours,
        "subjects": clean_subjects,
        "tasks": tasks,
        "daily_bonus_dates": [],
        "created_at": now,
        "updated_at": now,
    }
    db.study_plans.delete_many({"student_id": sid})
    res = db.study_plans.insert_one(plan_doc)
    plan_doc["_id"] = res.inserted_id

    return jsonify({"plan": _decorate_plan(plan_doc, start_date.strftime("%Y-%m-%d"), subject_meta)}), 201


@study_plan_bp.patch("/tasks/<task_id>")
@require_role("student")
def toggle_plan_task(task_id):
    """Toggle task status or update time limit; awards +20 XP and +50 XP daily bonus on completion."""
    sid = current_user_id()
    db = get_db()
    plan = db.study_plans.find_one({"student_id": sid}, sort=[("updated_at", -1)])
    if not plan:
        return jsonify({"error": "Not found", "message": "No active study plan found."}), 404

    payload = request.get_json(silent=True) or {}
    tasks = list(plan.get("tasks") or [])
    target = next((t for t in tasks if t.get("id") == task_id), None)
    if not target:
        return jsonify({"error": "Not found", "message": "Study plan task not found."}), 404

    if "time_limit_minutes" in payload:
        try:
            limit_val = int(payload["time_limit_minutes"])
            if limit_val < 1 or limit_val > 480:
                return jsonify({"error": "Validation error", "message": "Time limit must be 1 to 480 minutes."}), 400
            target["time_limit_minutes"] = limit_val
        except (TypeError, ValueError):
            return jsonify({"error": "Validation error", "message": "Invalid time limit minutes."}), 400

    reward_info = None
    if "status" in payload or "time_limit_minutes" not in payload:
        req_status = (payload.get("status") or ("done" if target.get("status") != "done" else "pending")).strip().lower()
        if req_status not in {"pending", "done"}:
            return jsonify({"error": "Validation error", "message": "Status must be pending or done."}), 400

        was_done = target.get("status") == "done"
        target["status"] = req_status

        xp_to_award = 0
        daily_bonus_dates = list(plan.get("daily_bonus_dates") or [])
        daily_sweep_now = False

        if req_status == "done" and not was_done:
            if not target.get("xp_awarded"):
                target["xp_awarded"] = True
                xp_to_award += XP_PLAN_SLOT_DONE

            task_date = target["date"]
            same_day_tasks = [t for t in tasks if t.get("date") == task_date]
            if same_day_tasks and all(t.get("status") == "done" for t in same_day_tasks):
                if task_date not in daily_bonus_dates:
                    daily_bonus_dates.append(task_date)
                    xp_to_award += XP_DAILY_SWEEP
                    daily_sweep_now = True

        student_doc = db.users.find_one({"_id": sid})
        if student_doc and (xp_to_award > 0 or (req_status == "done" and not was_done)):
            reward_info = award_xp(
                db,
                student_doc,
                xp_to_award,
                action_type="plan",
                activity_date=payload.get("activity_date") or today_str(),
                daily_sweep_awarded=daily_sweep_now,
            )
    else:
        daily_bonus_dates = list(plan.get("daily_bonus_dates") or [])

    db.study_plans.update_one(
        {"_id": plan["_id"]},
        {
            "$set": {
                "tasks": tasks,
                "daily_bonus_dates": daily_bonus_dates,
                "updated_at": utc_now(),
            }
        },
    )
    updated_plan = db.study_plans.find_one({"_id": plan["_id"]})
    subject_meta = _load_subject_meta(db, sid)

    return jsonify(
        {
            "task": target,
            "plan": _decorate_plan(updated_plan, payload.get("activity_date"), subject_meta),
            "reward": reward_info,
        }
    ), 200


@study_plan_bp.patch("/tasks/<task_id>/timer")
@require_role("student")
def update_task_time_limit(task_id):
    """Persist custom time limit (in minutes) for a syllabus/study-plan task."""
    sid = current_user_id()
    db = get_db()
    plan = db.study_plans.find_one({"student_id": sid}, sort=[("updated_at", -1)])
    if not plan:
        return jsonify({"error": "Not found", "message": "No active study plan found."}), 404

    payload = request.get_json(silent=True) or {}
    try:
        limit_val = int(payload.get("time_limit_minutes"))
    except (TypeError, ValueError):
        return jsonify({"error": "Validation error", "message": "Valid time_limit_minutes integer required."}), 400

    if limit_val < 1 or limit_val > 480:
        return jsonify({"error": "Validation error", "message": "Time limit must be between 1 and 480 minutes."}), 400

    tasks = list(plan.get("tasks") or [])
    target = next((t for t in tasks if t.get("id") == task_id), None)
    if not target:
        return jsonify({"error": "Not found", "message": "Study plan task not found."}), 404

    target["time_limit_minutes"] = limit_val
    db.study_plans.update_one(
        {"_id": plan["_id"]},
        {"$set": {"tasks": tasks, "updated_at": utc_now()}},
    )
    updated_plan = db.study_plans.find_one({"_id": plan["_id"]})
    subject_meta = _load_subject_meta(db, sid)
    return jsonify(
        {
            "task": target,
            "plan": _decorate_plan(updated_plan, payload.get("today"), subject_meta),
        }
    ), 200


@study_plan_bp.post("/reschedule")
@require_role("student")
def reschedule_missed_tasks():
    """Shift incomplete past-due tasks forward cleanly without duplicating tasks or leaving empty days."""
    sid = current_user_id()
    db = get_db()
    plan = db.study_plans.find_one({"student_id": sid}, sort=[("updated_at", -1)])
    if not plan:
        return jsonify({"error": "Not found", "message": "No active study plan found."}), 404

    payload = request.get_json(silent=True) or {}
    ref_date = _parse_date(payload.get("reference_date")) or datetime.now(timezone.utc).date()
    ref_date_str = ref_date.strftime("%Y-%m-%d")
    exam_date = _parse_date(plan.get("exam_date")) or ref_date

    # Deduplicate existing tasks safely and separate missed past incomplete tasks
    seen_ids = set()
    tasks = []
    for t in plan.get("tasks") or []:
        tid = t.get("id")
        if not tid or tid in seen_ids or not _parse_date(t.get("date")):
            continue
        seen_ids.add(tid)
        tasks.append(dict(t))

    missed = [t for t in tasks if t.get("status") != "done" and t.get("date", "") < ref_date_str]
    subject_meta = _load_subject_meta(db, sid)

    if not missed:
        return (
            jsonify(
                {
                    "rescheduled_count": 0,
                    "message": "No missed past-day tasks found — you are right on schedule.",
                    "plan": _decorate_plan(plan, ref_date_str, subject_meta),
                }
            ),
            200,
        )

    # If the original exam date has already passed, extend schedule gracefully 2 days ahead
    effective_exam_date = exam_date if exam_date >= ref_date else ref_date + timedelta(days=2)
    remaining_days = min(60, max(1, (effective_exam_date - ref_date).days + 1))
    target_dates = [(ref_date + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(remaining_days)]

    non_rev_dates = []
    for d_str in target_dates:
        day_tasks = [t for t in tasks if t.get("date") == d_str]
        if not day_tasks or not all(t.get("is_revision") for t in day_tasks):
            non_rev_dates.append(d_str)
    candidate_dates = non_rev_dates or target_dates

    # Load-balance only across pending/incomplete tasks so already-done items don't distort balance
    day_loads = {
        d_str: sum(
            int(t.get("duration_minutes", 45))
            for t in tasks
            if t.get("date") == d_str and t.get("status") != "done"
        )
        for d_str in candidate_dates
    }

    for task in missed:
        best_day = min(candidate_dates, key=lambda d: (day_loads[d], d))
        task["date"] = best_day
        task["rescheduled"] = True
        day_loads[best_day] += int(task.get("duration_minutes", 45))

    db.study_plans.update_one(
        {"_id": plan["_id"]},
        {
            "$set": {
                "tasks": tasks,
                "exam_date": effective_exam_date.strftime("%Y-%m-%d"),
                "updated_at": utc_now(),
            }
        },
    )
    updated_plan = db.study_plans.find_one({"_id": plan["_id"]})
    return (
        jsonify(
            {
                "rescheduled_count": len(missed),
                "message": f"Shifted {len(missed)} missed task(s) forward cleanly into your upcoming days.",
                "plan": _decorate_plan(updated_plan, ref_date_str, subject_meta),
            }
        ),
        200,
    )
