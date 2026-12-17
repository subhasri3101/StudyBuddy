from datetime import datetime, timezone
from functools import wraps
from bson import ObjectId
from bson.errors import InvalidId
from flask import jsonify
from flask_jwt_extended import get_jwt, get_jwt_identity, verify_jwt_in_request


def utc_now():
    """Return timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def parse_object_id(value):
    """Safely convert a string ID to BSON ObjectId, or return None if invalid."""
    if isinstance(value, ObjectId):
        return value
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError):
        return None


def serialize_doc(doc):
    """Recursively convert MongoDB ObjectId and datetime fields to JSON-safe values."""
    if doc is None:
        return None
    if isinstance(doc, list):
        return [serialize_doc(item) for item in doc]
    if isinstance(doc, dict):
        result = {}
        for key, value in doc.items():
            out_key = "id" if key == "_id" else key
            if isinstance(value, ObjectId):
                result[out_key] = str(value)
            elif isinstance(value, datetime):
                result[out_key] = value.isoformat()
            elif isinstance(value, (dict, list)):
                result[out_key] = serialize_doc(value)
            else:
                result[out_key] = value
        return result
    if isinstance(doc, ObjectId):
        return str(doc)
    if isinstance(doc, datetime):
        return doc.isoformat()
    return doc


def require_role(*allowed_roles):
    """Decorator enforcing JWT authentication and one of the allowed user roles."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            role = claims.get("role")
            if role not in allowed_roles:
                return (
                    jsonify(
                        {
                            "error": "Forbidden",
                            "message": f"Role '{role}' is not permitted for this action.",
                        }
                    ),
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def current_user_id():
    """Return the authenticated user's ObjectId from JWT identity."""
    return parse_object_id(get_jwt_identity())
