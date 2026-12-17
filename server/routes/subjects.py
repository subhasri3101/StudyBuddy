from flask import Blueprint, jsonify, request
from pymongo.errors import DuplicateKeyError

from db import get_db
from utils import current_user_id, parse_object_id, require_role, serialize_doc, utc_now

subjects_bp = Blueprint("subjects", __name__, url_prefix="/api/subjects")


@subjects_bp.get("")
@require_role("student")
def list_subjects():
    """List custom subjects created by the authenticated student."""
    sid = current_user_id()
    db = get_db()
    docs = list(db.subjects.find({"student_id": sid}).sort("name", 1))
    return jsonify({"subjects": serialize_doc(docs)}), 200


@subjects_bp.post("")
@require_role("student")
def create_subject():
    """Create a custom student-chosen subject with color and emoji icon."""
    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()[:60]
    color = (payload.get("color") or "#2563EB").strip()[:20]
    icon = (payload.get("icon") or "📚").strip()[:12] or "📚"

    if not name:
        return jsonify({"error": "Validation error", "message": "Subject name is required."}), 400

    sid = current_user_id()
    db = get_db()
    doc = {
        "student_id": sid,
        "name": name,
        "name_lower": name.lower(),
        "color": color,
        "icon": icon,
        "created_at": utc_now(),
        "updated_at": utc_now(),
    }
    try:
        res = db.subjects.insert_one(doc)
    except DuplicateKeyError:
        return jsonify({"error": "Conflict", "message": f'"{name}" is already in your subjects.'}), 409

    doc["_id"] = res.inserted_id
    return jsonify({"subject": serialize_doc(doc)}), 201


@subjects_bp.put("/<subject_id>")
@require_role("student")
def update_subject(subject_id):
    """Update a student-owned subject name, color, or icon."""
    oid = parse_object_id(subject_id)
    if not oid:
        return jsonify({"error": "Validation error", "message": "Invalid subject id."}), 400

    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()[:60]
    color = (payload.get("color") or "#2563EB").strip()[:20]
    icon = (payload.get("icon") or "📚").strip()[:12] or "📚"

    if not name:
        return jsonify({"error": "Validation error", "message": "Subject name is required."}), 400

    sid = current_user_id()
    db = get_db()
    try:
        result = db.subjects.update_one(
            {"_id": oid, "student_id": sid},
            {"$set": {"name": name, "name_lower": name.lower(), "color": color, "icon": icon, "updated_at": utc_now()}},
        )
    except DuplicateKeyError:
        return jsonify({"error": "Conflict", "message": f'"{name}" already exists.'}), 409

    if result.matched_count == 0:
        return jsonify({"error": "Not found", "message": "Subject not found."}), 404

    updated = db.subjects.find_one({"_id": oid})
    return jsonify({"subject": serialize_doc(updated)}), 200


@subjects_bp.delete("/<subject_id>")
@require_role("student")
def delete_subject(subject_id):
    """Delete a student-owned subject."""
    oid = parse_object_id(subject_id)
    if not oid:
        return jsonify({"error": "Validation error", "message": "Invalid subject id."}), 400

    sid = current_user_id()
    db = get_db()
    result = db.subjects.delete_one({"_id": oid, "student_id": sid})
    if result.deleted_count == 0:
        return jsonify({"error": "Not found", "message": "Subject not found."}), 404
    return jsonify({"deleted": True, "id": subject_id}), 200
