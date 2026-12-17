import re
from datetime import datetime
from flask import Blueprint, jsonify, request

from db import get_db
from utils import current_user_id, parse_object_id, require_role, serialize_doc, utc_now

timetable_bp = Blueprint("timetable", __name__, url_prefix="/api/timetable")

VALID_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def _to_minutes(hhmm):
    match = TIME_RE.match((hhmm or "").strip())
    if not match:
        return None
    return int(match.group(1)) * 60 + int(match.group(2))


def _format_minutes(minutes):
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def analyze_timetable(slots, local_day=None, local_time=None):
    """Group slots Mon-Sat, compute free gaps >= 15 mins, and identify today's upcoming slot."""
    serialized = serialize_doc(slots)
    grouped = {day: [] for day in VALID_DAYS}
    for slot in serialized:
        day = slot.get("day")
        if day in grouped:
            grouped[day].append(slot)

    gaps_by_day = {}
    for day in VALID_DAYS:
        day_slots = sorted(
            grouped[day],
            key=lambda s: (_to_minutes(s.get("start_time")) or 0, _to_minutes(s.get("end_time")) or 0),
        )
        grouped[day] = day_slots
        gaps = []
        for idx in range(len(day_slots) - 1):
            curr_end = _to_minutes(day_slots[idx].get("end_time"))
            next_start = _to_minutes(day_slots[idx + 1].get("start_time"))
            if curr_end is not None and next_start is not None and next_start - curr_end >= 15:
                gaps.append(
                    {
                        "day": day,
                        "start_time": _format_minutes(curr_end),
                        "end_time": _format_minutes(next_start),
                        "duration_minutes": next_start - curr_end,
                    }
                )
        gaps_by_day[day] = gaps

    now = datetime.now()
    active_day = local_day if local_day in VALID_DAYS else now.strftime("%A")
    now_mins = _to_minutes(local_time)
    if now_mins is None:
        now_mins = now.hour * 60 + now.minute

    today_slots = grouped.get(active_day, [])
    next_upcoming_slot = None
    in_progress_slot = None

    for slot in today_slots:
        s_min = _to_minutes(slot.get("start_time"))
        e_min = _to_minutes(slot.get("end_time"))
        if s_min is None or e_min is None:
            continue
        if s_min <= now_mins < e_min and in_progress_slot is None:
            in_progress_slot = slot
        elif s_min > now_mins and next_upcoming_slot is None:
            next_upcoming_slot = slot

    return {
        "days": VALID_DAYS,
        "slots": serialized,
        "slots_by_day": grouped,
        "gaps_by_day": gaps_by_day,
        "today_day": active_day,
        "today_slots": today_slots,
        "today_gaps": gaps_by_day.get(active_day, []),
        "in_progress_slot": in_progress_slot,
        "next_upcoming_slot": next_upcoming_slot,
    }


def _validate_slot_payload(payload):
    day = (payload.get("day") or "").strip().title()
    subject = (payload.get("subject") or "").strip()
    start_time = (payload.get("start_time") or "").strip()
    end_time = (payload.get("end_time") or "").strip()
    note = (payload.get("note") or "").strip()
    slot_type = (payload.get("slot_type") or "class").strip().lower()
    if slot_type not in {"class", "study"}:
        slot_type = "class"

    color = (payload.get("color") or "#2563EB").strip()

    if day not in VALID_DAYS:
        return None, "Day must be Monday through Saturday."
    if not subject:
        return None, "Subject is required."
    s_mins = _to_minutes(start_time)
    e_mins = _to_minutes(end_time)
    if s_mins is None or e_mins is None:
        return None, "Valid HH:MM start and end times are required."
    if e_mins <= s_mins:
        return None, "End time must be after start time."

    return {
        "day": day,
        "subject": subject[:60],
        "start_time": start_time,
        "end_time": end_time,
        "note": note[:120],
        "slot_type": slot_type,
        "color": color[:20],
    }, None


@timetable_bp.get("")
@require_role("student")
def list_timetable():
    """Return weekly timetable slots, computed free gaps, and today's next slot."""
    sid = current_user_id()
    db = get_db()
    slots = list(db.timetable_slots.find({"student_id": sid}))
    analysis = analyze_timetable(
        slots,
        local_day=request.args.get("local_day"),
        local_time=request.args.get("local_time"),
    )
    return jsonify(analysis), 200


@timetable_bp.post("")
@require_role("student")
def create_slot():
    """Add a new weekly timetable class or study slot."""
    payload = request.get_json(silent=True) or {}
    clean, err = _validate_slot_payload(payload)
    if err:
        return jsonify({"error": "Validation error", "message": err}), 400

    sid = current_user_id()
    db = get_db()
    doc = {
        **clean,
        "student_id": sid,
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    res = db.timetable_slots.insert_one(doc)
    doc["_id"] = res.inserted_id
    return jsonify({"slot": serialize_doc(doc)}), 201


@timetable_bp.put("/<slot_id>")
@require_role("student")
def update_slot(slot_id):
    """Update an existing timetable slot owned by the student."""
    oid = parse_object_id(slot_id)
    if not oid:
        return jsonify({"error": "Validation error", "message": "Invalid slot id."}), 400

    payload = request.get_json(silent=True) or {}
    clean, err = _validate_slot_payload(payload)
    if err:
        return jsonify({"error": "Validation error", "message": err}), 400

    sid = current_user_id()
    db = get_db()
    result = db.timetable_slots.update_one(
        {"_id": oid, "student_id": sid},
        {"$set": {**clean, "updated_at": utc_now()}},
    )
    if result.matched_count == 0:
        return jsonify({"error": "Not found", "message": "Timetable slot not found."}), 404

    updated = db.timetable_slots.find_one({"_id": oid})
    return jsonify({"slot": serialize_doc(updated)}), 200


@timetable_bp.delete("/<slot_id>")
@require_role("student")
def delete_slot(slot_id):
    """Delete a timetable slot owned by the student."""
    oid = parse_object_id(slot_id)
    if not oid:
        return jsonify({"error": "Validation error", "message": "Invalid slot id."}), 400

    sid = current_user_id()
    db = get_db()
    result = db.timetable_slots.delete_one({"_id": oid, "student_id": sid})
    if result.deleted_count == 0:
        return jsonify({"error": "Not found", "message": "Timetable slot not found."}), 404
    return jsonify({"deleted": True, "id": slot_id}), 200
