from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from werkzeug.exceptions import HTTPException

from config import Config
from db import get_db, init_db, persist_mock_db
from routes.auth import auth_bp
from routes.focus import focus_bp
from routes.notes import notes_bp
from routes.study_plan import study_plan_bp
from routes.subjects import subjects_bp
from routes.timetable import timetable_bp
from seed.seed_data import seed_demo_data


def create_app(test_config=None, mock_client=None, auto_seed=True):
    """Create and configure the Study Buddy Personal Study Planner Flask app."""
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": app.config["CORS_ORIGINS"],
                "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"],
            }
        },
    )
    JWTManager(app)
    init_db(app, mock_client=mock_client)

    if auto_seed:
        try:
            seed_demo_data(get_db())
            persist_mock_db()
        except Exception as exc:
            app.logger.warning("Auto-seed skipped: %s", exc)

    app.register_blueprint(auth_bp)
    app.register_blueprint(subjects_bp)
    app.register_blueprint(timetable_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(study_plan_bp)
    app.register_blueprint(focus_bp)

    @app.after_request
    def save_mock_state(response):
        if (
            app.config.get("USE_MOCK_DB")
            and not app.config.get("TESTING")
            and request.method in {"POST", "PUT", "PATCH", "DELETE"}
            and response.status_code < 400
        ):
            try:
                persist_mock_db()
            except Exception as exc:
                app.logger.warning("Mock JSON persist skipped: %s", exc)
        return response

    @app.get("/api/health")
    def health():
        return jsonify(
            {
                "status": "ok",
                "service": "study-buddy-planner-api",
                "db_mode": "mock" if app.config.get("USE_MOCK_DB") or mock_client else "mongodb",
            }
        ), 200

    @app.errorhandler(HTTPException)
    def handle_http_error(err):
        return jsonify({"error": err.name, "message": err.description}), err.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(err):
        app.logger.exception("Unhandled API error: %s", err)
        return jsonify({"error": "Server error", "message": str(err) or "Internal server error."}), 500

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=app.config["PORT"], debug=True)
