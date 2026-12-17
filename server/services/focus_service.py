"""XP, level progression, streaks, badges, and Break Zone unlock logic."""

from datetime import datetime, timedelta, timezone

AVATAR_IDS = [
    "scholar_owl",
    "math_fox",
    "science_panda",
    "astro_cat",
    "lotus_deer",
    "tamil_peacock",
    "geo_turtle",
    "star_lion",
]

XP_NOTE_DONE = 10
XP_PLAN_SLOT_DONE = 20
XP_DAILY_SWEEP = 50
XP_POMODORO = 25

LEVEL_TIERS = [
    {"index": 1, "name": "Rookie", "name_ta": "ஆரம்ப நிலை", "min_xp": 0, "next_xp": 150},
    {"index": 2, "name": "Focused", "name_ta": "கவன நிலை", "min_xp": 150, "next_xp": 400},
    {"index": 3, "name": "Consistent", "name_ta": "தொடர் முயற்சி", "min_xp": 400, "next_xp": 800},
    {"index": 4, "name": "Exam Ready", "name_ta": "தேர்வுத் தயார்", "min_xp": 800, "next_xp": None},
]

BADGE_CATALOG = {
    "first_task": {
        "code": "first_task",
        "title_en": "First Step",
        "title_ta": "முதல் படி",
        "desc_en": "Completed your first note, study slot, or focus timer.",
        "desc_ta": "முதல் குறிப்பு, பாட நேரம் அல்லது கவன நேரத்தை முடித்தீர்கள்.",
    },
    "first_bloom": {
        "code": "first_bloom",
        "title_en": "First Bloom",
        "title_ta": "முதல் மலர்",
        "desc_en": "Grew your first plant in the Pomodoro Focus Garden.",
        "desc_ta": "கவனத் தோட்டத்தில் உங்கள் முதல் செடியை வளர்த்தீர்கள்.",
    },
    "zero_pending_notes": {
        "code": "zero_pending_notes",
        "title_en": "Zero Pending Notes",
        "title_ta": "நிலுவை இல்லாத குறிப்புகள்",
        "desc_en": "Cleared all pending notes and homework in your tracker.",
        "desc_ta": "உங்கள் குறிப்புகள் அனைத்தையும் முடித்துவிட்டீர்கள்.",
    },
    "weekend_warrior": {
        "code": "weekend_warrior",
        "title_en": "Weekend Warrior",
        "title_ta": "வார இறுதி வீரர்",
        "desc_en": "Completed a study task or focus session on a weekend.",
        "desc_ta": "சனி அல்லது ஞாயிறு அன்று கற்றல் பணியை முடித்தீர்கள்.",
    },
    "daily_sweep": {
        "code": "daily_sweep",
        "title_en": "Daily Sweep",
        "title_ta": "நாள் முழுமை சாதனை",
        "desc_en": "Completed every scheduled study task in a day (+50 XP).",
        "desc_ta": "ஒரு நாளின் அனைத்து பாடத் திட்டப் பணிகளையும் முடித்தீர்கள்.",
    },
    "streak_3": {
        "code": "streak_3",
        "title_en": "3-Day Focus Streak",
        "title_ta": "3 நாள் தொடர் கவனம்",
        "desc_en": "Maintained your study streak for 3 consecutive days.",
        "desc_ta": "தொடர்ந்து 3 நாட்கள் கற்றல் தொடர்ச்சியைப் பேணினீர்கள்.",
    },
}


def today_str(now=None):
    dt = now or datetime.now(timezone.utc)
    return dt.strftime("%Y-%m-%d")


def compute_level(xp_total):
    """Map XP into Rookie -> Focused -> Consistent -> Exam Ready progression tiers."""
    xp = max(0, int(xp_total or 0))
    active_tier = LEVEL_TIERS[0]
    next_tier = LEVEL_TIERS[1]
    for i, tier in enumerate(LEVEL_TIERS):
        if xp >= tier["min_xp"]:
            active_tier = tier
            next_tier = LEVEL_TIERS[i + 1] if i + 1 < len(LEVEL_TIERS) else None

    if next_tier:
        span = next_tier["min_xp"] - active_tier["min_xp"]
        gained = xp - active_tier["min_xp"]
        pct = min(100, round((gained / max(1, span)) * 100))
    else:
        span = 0
        gained = xp - active_tier["min_xp"]
        pct = 100

    return {
        "level": active_tier["index"],
        "level_name": active_tier["name"],
        "level_name_ta": active_tier["name_ta"],
        "xp_total": xp,
        "xp_in_level": gained,
        "xp_for_next_level": span,
        "next_level_xp": next_tier["min_xp"] if next_tier else None,
        "next_level_name": next_tier["name"] if next_tier else None,
        "progress_percent": pct,
        "tiers": LEVEL_TIERS,
    }


def ensure_profile(db, student_doc):
    """Ensure a student has an initialized Focus/XP profile."""
    sid = student_doc["_id"]
    existing = db.gamification_profiles.find_one({"student_id": sid})
    if existing:
        return existing

    name_parts = (student_doc.get("name") or "Student").split()
    default_alias = name_parts[0] if len(name_parts) == 1 else f"{name_parts[0]} {name_parts[1][0]}."
    doc = {
        "student_id": sid,
        "education_level": student_doc.get("education_level") or "School (Class 1–12)",
        "avatar_id": AVATAR_IDS[hash(str(sid)) % len(AVATAR_IDS)],
        "avatar_data_url": student_doc.get("avatar_data_url") or "",
        "display_alias": default_alias,
        "xp_total": 0,
        "level": 1,
        "level_name": "Rookie",
        "current_streak": 0,
        "longest_streak": 0,
        "last_activity_date": None,
        "earned_badges": [],
        "updated_at": datetime.now(timezone.utc),
    }
    db.gamification_profiles.insert_one(doc)
    return doc


def evaluate_and_unlock_badges(db, profile, activity_date=None, daily_sweep_awarded=False):
    """Check milestone conditions from planner/focus collections and unlock badges."""
    sid = profile["student_id"]
    earned_codes = {b["code"] for b in profile.get("earned_badges", [])}
    newly_unlocked = []
    now = datetime.now(timezone.utc)

    def unlock(code):
        if code not in earned_codes and code in BADGE_CATALOG:
            earned_codes.add(code)
            newly_unlocked.append({"code": code, "unlocked_at": now.isoformat()})

    total_notes = db.notes.count_documents({"student_id": sid})
    done_notes = db.notes.count_documents({"student_id": sid, "status": "done"})
    pending_notes = db.notes.count_documents({"student_id": sid, "status": {"$ne": "done"}})
    plants_count = db.focus_garden.count_documents({"student_id": sid})
    total_actions = sum(
        int(doc.get("actions_count", 0))
        for doc in db.daily_activity.find({"student_id": sid})
    )

    if done_notes >= 1 or plants_count >= 1 or total_actions >= 1:
        unlock("first_task")
    if plants_count >= 1:
        unlock("first_bloom")
    if total_notes >= 1 and pending_notes == 0:
        unlock("zero_pending_notes")
    if daily_sweep_awarded:
        unlock("daily_sweep")
    if int(profile.get("longest_streak", 0)) >= 3:
        unlock("streak_3")

    if activity_date:
        try:
            dt = datetime.strptime(activity_date, "%Y-%m-%d")
            if dt.weekday() >= 5:
                unlock("weekend_warrior")
        except ValueError:
            pass
    elif now.weekday() >= 5 and total_actions >= 1:
        unlock("weekend_warrior")

    if newly_unlocked:
        updated_badges = list(profile.get("earned_badges", [])) + newly_unlocked
        db.gamification_profiles.update_one(
            {"student_id": sid},
            {"$set": {"earned_badges": updated_badges, "updated_at": now}},
        )
        profile["earned_badges"] = updated_badges

    return newly_unlocked


def record_daily_action(db, student_id, action_type="task", activity_date=None):
    """Record a qualifying focus/task completion today to unlock the Break Zone."""
    date_key = activity_date or today_str()
    inc = {"actions_count": 1}
    if action_type == "note":
        inc["notes_done_count"] = 1
    elif action_type == "plan":
        inc["plan_done_count"] = 1
    elif action_type == "pomodoro":
        inc["pomodoro_count"] = 1

    db.daily_activity.update_one(
        {"student_id": student_id, "date": date_key},
        {"$inc": inc, "$set": {"updated_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return date_key


def get_today_activity(db, student_id, date_key=None):
    key = date_key or today_str()
    doc = db.daily_activity.find_one({"student_id": student_id, "date": key}) or {}
    actions = int(doc.get("actions_count", 0))
    return {
        "date": key,
        "actions_count": actions,
        "notes_done_count": int(doc.get("notes_done_count", 0)),
        "plan_done_count": int(doc.get("plan_done_count", 0)),
        "pomodoro_count": int(doc.get("pomodoro_count", 0)),
        "break_zone_unlocked": actions >= 1,
    }


def award_xp(
    db,
    student_doc,
    xp_amount,
    action_type="task",
    activity_date=None,
    daily_sweep_awarded=False,
    count_break_unlock=True,
):
    """Award XP, advance streak, unlock today's Break Zone, and check badges."""
    profile = ensure_profile(db, student_doc)
    now = datetime.now(timezone.utc)
    today = activity_date or today_str(now)
    yesterday = (datetime.strptime(today, "%Y-%m-%d") - timedelta(days=1)).strftime("%Y-%m-%d")

    last_date = profile.get("last_activity_date")
    streak = int(profile.get("current_streak", 0))
    if last_date == today:
        streak = max(1, streak)
    elif last_date == yesterday:
        streak += 1
    else:
        streak = 1

    longest = max(int(profile.get("longest_streak", 0)), streak)
    new_xp = int(profile.get("xp_total", 0)) + max(0, int(xp_amount))
    level_info = compute_level(new_xp)

    db.gamification_profiles.update_one(
        {"student_id": student_doc["_id"]},
        {
            "$set": {
                "xp_total": new_xp,
                "level": level_info["level"],
                "level_name": level_info["level_name"],
                "current_streak": streak,
                "longest_streak": longest,
                "last_activity_date": today,
                "updated_at": now,
            }
        },
    )

    profile["xp_total"] = new_xp
    profile["level"] = level_info["level"]
    profile["level_name"] = level_info["level_name"]
    profile["current_streak"] = streak
    profile["longest_streak"] = longest
    profile["last_activity_date"] = today

    if count_break_unlock:
        record_daily_action(db, student_doc["_id"], action_type=action_type, activity_date=today)

    newly_unlocked = evaluate_and_unlock_badges(
        db,
        profile,
        activity_date=today,
        daily_sweep_awarded=daily_sweep_awarded,
    )
    return {
        "xp_awarded": int(xp_amount),
        "level_info": level_info,
        "current_streak": streak,
        "longest_streak": longest,
        "break_zone_unlocked": get_today_activity(db, student_doc["_id"], today)["break_zone_unlocked"],
        "newly_unlocked_badges": [BADGE_CATALOG[b["code"]] for b in newly_unlocked],
    }


def enrich_badges(earned_badges):
    """Return full badge catalog with unlocked flags."""
    earned_map = {b["code"]: b.get("unlocked_at") for b in (earned_badges or [])}
    return [
        {
            **meta,
            "unlocked": code in earned_map,
            "unlocked_at": earned_map.get(code),
        }
        for code, meta in BADGE_CATALOG.items()
    ]
