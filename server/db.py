from pathlib import Path
from bson import json_util
from pymongo import ASCENDING, DESCENDING, MongoClient

_client = None
_db = None
_persist_path = None

PERSISTED_COLLECTIONS = [
    "users",
    "gamification_profiles",
    "subjects",
    "timetable_slots",
    "notes",
    "scratchpads",
    "study_plans",
    "focus_garden",
    "game_scores",
    "daily_activity",
]


def _load_mock_snapshot(db, path):
    if not path.exists():
        return False
    try:
        raw = path.read_text(encoding="utf-8")
        if not raw.strip():
            return False
        payload = json_util.loads(raw)
        if not isinstance(payload, dict):
            return False
        for col_name, docs in payload.items():
            if col_name in PERSISTED_COLLECTIONS and isinstance(docs, list) and docs:
                db[col_name].insert_many(docs)
        return True
    except Exception:
        return False


def persist_mock_db():
    """Persist in-memory mock database collections to JSON when running in mock mode."""
    if _db is None or _persist_path is None:
        return
    snapshot = {}
    for col_name in PERSISTED_COLLECTIONS:
        snapshot[col_name] = list(_db[col_name].find())
    _persist_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = _persist_path.with_suffix(".tmp")
    tmp_path.write_text(json_util.dumps(snapshot, indent=2), encoding="utf-8")
    tmp_path.replace(_persist_path)


def init_db(app, mock_client=None):
    """Initialize MongoDB or mock JSON-backed storage and ensure indexes."""
    global _client, _db, _persist_path

    if mock_client is not None:
        _client = mock_client
        _persist_path = None
    elif app.config.get("USE_MOCK_DB"):
        import mongomock

        _client = mongomock.MongoClient()
        if app.config.get("TESTING"):
            _persist_path = None
        else:
            _persist_path = Path(
                app.config.get("MOCK_DB_FILE")
                or Path(__file__).resolve().parent / "mock_db.json"
            )
    else:
        _client = MongoClient(
            app.config["MONGO_URI"],
            serverSelectionTimeoutMS=5000,
        )
        _persist_path = None

    _db = _client[app.config["MONGO_DB_NAME"]]

    if _persist_path is not None:
        _load_mock_snapshot(_db, _persist_path)

    _ensure_indexes(_db)
    return _db


def get_db():
    """Return the active database handle."""
    if _db is None:
        raise RuntimeError("Database has not been initialized. Call init_db(app) first.")
    return _db


def _ensure_indexes(db):
    """Create indexes required for planner, focus, and authentication collections."""
    db.users.create_index([("email", ASCENDING)], unique=True)
    db.gamification_profiles.create_index([("student_id", ASCENDING)], unique=True)
    db.subjects.create_index([("student_id", ASCENDING), ("name_lower", ASCENDING)], unique=True)
    db.timetable_slots.create_index([("student_id", ASCENDING), ("day", ASCENDING), ("start_time", ASCENDING)])
    db.notes.create_index([("student_id", ASCENDING), ("subject", ASCENDING), ("status", ASCENDING)])
    db.scratchpads.create_index([("student_id", ASCENDING), ("subject", ASCENDING)], unique=True)
    db.study_plans.create_index([("student_id", ASCENDING), ("updated_at", DESCENDING)])
    db.focus_garden.create_index([("student_id", ASCENDING), ("completed_at", DESCENDING)])
    db.game_scores.create_index([("student_id", ASCENDING), ("game_id", ASCENDING)], unique=True)
    db.daily_activity.create_index([("student_id", ASCENDING), ("date", ASCENDING)], unique=True)
