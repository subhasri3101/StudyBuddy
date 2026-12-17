from flask import Blueprint, jsonify, request

from db import get_db
from services.focus_service import (
    XP_NOTE_DONE,
    award_xp,
    ensure_profile,
    evaluate_and_unlock_badges,
    get_today_activity,
    today_str,
)
from utils import current_user_id, parse_object_id, require_role, serialize_doc, utc_now

notes_bp = Blueprint("notes", __name__, url_prefix="/api/notes")

VALID_PRIORITIES = {"urgent", "normal"}
VALID_STATUSES = {"pending", "in_progress", "done"}


def _build_subject_progress(notes_docs, scratchpad_docs):
    subjects = {}
    for doc in notes_docs:
        subj = doc.get("subject") or "General"
        bucket = subjects.setdefault(
            subj,
            {"subject": subj, "total": 0, "done": 0, "in_progress": 0, "pending": 0},
        )
        bucket["total"] += 1
        st = doc.get("status", "pending")
        if st == "done":
            bucket["done"] += 1
        elif st == "in_progress":
            bucket["in_progress"] += 1
        else:
            bucket["pending"] += 1

    for pad in scratchpad_docs:
        subj = pad.get("subject") or "General"
        subjects.setdefault(
            subj,
            {"subject": subj, "total": 0, "done": 0, "in_progress": 0, "pending": 0},
        )

    progress_list = []
    for subj, stats in sorted(subjects.items()):
        total = stats["total"]
        stats["percent"] = round((stats["done"] / total) * 100) if total else 0
        progress_list.append(stats)

    return progress_list


@notes_bp.get("")
@require_role("student")
def list_notes():
    """Return pending/completed notes, subject progress percentages, and scratchpads."""
    sid = current_user_id()
    db = get_db()
    notes_docs = list(db.notes.find({"student_id": sid}).sort([("status", 1), ("due_date", 1), ("created_at", -1)]))
    scratchpads = list(db.scratchpads.find({"student_id": sid}))
    pad_map = {pad["subject"]: pad.get("content", "") for pad in scratchpads}
    subject_progress = _build_subject_progress(notes_docs, scratchpads)

    pending_count = sum(1 for n in notes_docs if n.get("status") != "done")
    urgent_count = sum(1 for n in notes_docs if n.get("status") != "done" and n.get("priority") == "urgent")

    return jsonify(
        {
            "notes": serialize_doc(notes_docs),
            "subject_progress": subject_progress,
            "scratchpads": pad_map,
            "summary": {
                "total": len(notes_docs),
                "pending_count": pending_count,
                "urgent_count": urgent_count,
                "done_count": len(notes_docs) - pending_count,
            },
        }
    ), 200


@notes_bp.post("")
@require_role("student")
def create_note():
    """Create a pending note/homework checklist item."""
    payload = request.get_json(silent=True) or {}
    title = (payload.get("title") or "").strip()
    subject = (payload.get("subject") or "").strip()
    due_date = (payload.get("due_date") or "").strip()
    priority = (payload.get("priority") or "normal").strip().lower()
    status = (payload.get("status") or "pending").strip().lower()

    if not title or not subject:
        return jsonify({"error": "Validation error", "message": "Title and subject are required."}), 400
    if priority not in VALID_PRIORITIES:
        priority = "normal"
    if status not in VALID_STATUSES:
        status = "pending"

    sid = current_user_id()
    db = get_db()
    student_doc = db.users.find_one({"_id": sid})
    note_doc = {
        "student_id": sid,
        "title": title[:140],
        "subject": subject[:60],
        "due_date": due_date[:20],
        "priority": priority,
        "status": status,
        "xp_awarded": status == "done",
        "created_at": utc_now(),
        "updated_at": utc_now(),
        "completed_at": utc_now() if status == "done" else None,
    }
    res = db.notes.insert_one(note_doc)
    note_doc["_id"] = res.inserted_id

    reward_info = None
    if status == "done" and student_doc:
        reward_info = award_xp(db, student_doc, XP_NOTE_DONE, action_type="note")
    elif student_doc:
        prof = ensure_profile(db, student_doc)
        evaluate_and_unlock_badges(db, prof)

    return jsonify({"note": serialize_doc(note_doc), "reward": reward_info}), 201


@notes_bp.patch("/<note_id>/status")
@notes_bp.put("/<note_id>")
@require_role("student")
def update_note(note_id):
    """Update note fields or toggle status; awards +10 XP on first completion."""
    oid = parse_object_id(note_id)
    if not oid:
        return jsonify({"error": "Validation error", "message": "Invalid note id."}), 400

    sid = current_user_id()
    db = get_db()
    existing = db.notes.find_one({"_id": oid, "student_id": sid})
    if not existing:
        return jsonify({"error": "Not found", "message": "Note not found."}), 404

    payload = request.get_json(silent=True) or {}
    updates = {"updated_at": utc_now()}

    if "title" in payload:
        title = str(payload["title"]).strip()
        if not title:
            return jsonify({"error": "Validation error", "message": "Title cannot be empty."}), 400
        updates["title"] = title[:140]
    if "subject" in payload:
        subj = str(payload["subject"]).strip()
        if subj:
            updates["subject"] = subj[:60]
    if "due_date" in payload:
        updates["due_date"] = str(payload["due_date"] or "").strip()[:20]
    if "priority" in payload:
        prio = str(payload["priority"]).strip().lower()
        if prio in VALID_PRIORITIES:
            updates["priority"] = prio

    next_status = existing.get("status", "pending")
    if "status" in payload:
        req_status = str(payload["status"]).strip().lower()
        if req_status not in VALID_STATUSES:
            return jsonify({"error": "Validation error", "message": "Invalid note status."}), 400
        next_status = req_status
        updates["status"] = next_status

    award_now = False
    if next_status == "done" and existing.get("status") != "done":
        updates["completed_at"] = utc_now()
        if not existing.get("xp_awarded"):
            updates["xp_awarded"] = True
            award_now = True

    db.notes.update_one({"_id": oid}, {"$set": updates})
    updated = db.notes.find_one({"_id": oid})

    student_doc = db.users.find_one({"_id": sid})
    reward_info = None
    if award_now and student_doc:
        reward_info = award_xp(
            db,
            student_doc,
            XP_NOTE_DONE,
            action_type="note",
            activity_date=payload.get("activity_date") or today_str(),
        )
    elif student_doc:
        prof = ensure_profile(db, student_doc)
        newly = evaluate_and_unlock_badges(db, prof)
        if newly or next_status == "done":
            act = get_today_activity(db, sid)
            reward_info = {
                "xp_awarded": 0,
                "break_zone_unlocked": act["break_zone_unlocked"],
                "newly_unlocked_badges": newly,
            }

    return jsonify({"note": serialize_doc(updated), "reward": reward_info}), 200


@notes_bp.delete("/<note_id>")
@require_role("student")
def delete_note(note_id):
    """Delete a note item."""
    oid = parse_object_id(note_id)
    if not oid:
        return jsonify({"error": "Validation error", "message": "Invalid note id."}), 400

    sid = current_user_id()
    db = get_db()
    result = db.notes.delete_one({"_id": oid, "student_id": sid})
    if result.deleted_count == 0:
        return jsonify({"error": "Not found", "message": "Note not found."}), 404

    student_doc = db.users.find_one({"_id": sid})
    if student_doc:
        evaluate_and_unlock_badges(db, ensure_profile(db, student_doc))

    return jsonify({"deleted": True, "id": note_id}), 200


@notes_bp.get("/scratchpads")
@require_role("student")
def get_scratchpads():
    """Return all subject scratchpads for the student."""
    sid = current_user_id()
    db = get_db()
    pads = list(db.scratchpads.find({"student_id": sid}))
    return jsonify({"scratchpads": {p["subject"]: p.get("content", "") for p in pads}}), 200


@notes_bp.put("/scratchpads/<path:subject>")
@require_role("student")
def save_scratchpad(subject):
    """Save rough formulas, key points, or reminders for a subject."""
    subj = subject.strip()[:60]
    if not subj:
        return jsonify({"error": "Validation error", "message": "Subject is required."}), 400

    payload = request.get_json(silent=True) or {}
    content = str(payload.get("content") or "")[:6000]
    sid = current_user_id()
    db = get_db()
    now = utc_now()
    db.scratchpads.update_one(
        {"student_id": sid, "subject": subj},
        {"$set": {"content": content, "updated_at": now}},
        upsert=True,
    )
    return jsonify({"subject": subj, "content": content, "updated_at": now.isoformat()}), 200
