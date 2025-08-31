import os
from datetime import timedelta


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key")
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "sqlite:///roadweave.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=30)

    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", os.path.join(os.getcwd(), "uploads"))
    THUMBNAILS_SUBDIR = os.getenv("THUMBNAILS_SUBDIR", "thumbnails")
    # Upload size limit (in MB). Increase if your reverse proxy allows larger bodies.
    MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "64"))
    MAX_CONTENT_LENGTH = MAX_UPLOAD_MB * 1024 * 1024

    ADMIN_USERNAME = os.getenv("ADMIN_USERNAME", "admin")
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin_password")

    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
    # Default to the requested latest light model
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite")
