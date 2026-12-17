import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    """Application configuration loaded from environment variables."""

    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/studybuddy")
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "studybuddy")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "studybuddy-dev-secret-key-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=12)
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:4173,http://127.0.0.1:4173",
        ).split(",")
        if origin.strip()
    ]
    USE_MOCK_DB = os.getenv("USE_MOCK_DB", "false").lower() == "true"
    PORT = int(os.getenv("PORT", "5000"))
    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", str(BASE_DIR / "uploads"))
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024  # 25 MB max file upload
