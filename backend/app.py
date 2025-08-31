from flask import Flask, request
from flask_cors import CORS
from .config import Config
from .extensions import db, jwt
from .routes.admin import admin_bp
from .routes.traveler import traveler_bp
from .routes.public import public_bp
from dotenv import load_dotenv
from flask_migrate import Migrate
from . import tasks
from flask import send_from_directory


def create_app(config_class: type = Config) -> Flask:
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app)
    db.init_app(app)
    jwt.init_app(app)
    Migrate(app, db)
    tasks.init_app(app)

    # Blueprints
    app.register_blueprint(admin_bp, url_prefix="/api/admin")
    app.register_blueprint(traveler_bp, url_prefix="/api/traveler")
    app.register_blueprint(public_bp, url_prefix="/api/public")

    @app.get("/health")
    def health():
        return {"status": "ok"}

    # Mirror health under /api for dev proxy convenience
    @app.get("/api/health")
    def api_health():
        return {"status": "ok"}

    @app.errorhandler(413)
    def too_large(_e):
        return {"error": "File too large. Increase MAX_UPLOAD_MB or reduce file size."}, 413

    @app.get("/api/uploads/<path:filename>")
    def serve_upload(filename: str):
        upload_dir = app.config["UPLOAD_FOLDER"]
        return send_from_directory(upload_dir, filename, as_attachment=False)

    @app.get("/api/uploads/thumbs/<path:filename>")
    def serve_upload_thumb(filename: str):
        thumbs_dir = os.path.join(app.config["UPLOAD_FOLDER"], app.config["THUMBNAILS_SUBDIR"])
        return send_from_directory(thumbs_dir, filename, as_attachment=False)

    @app.before_request
    def _support_alt_auth_header():
        # Allow X-Auth-Token: Bearer <token> as an alias for Authorization
        xhdr = request.headers.get("X-Auth-Token")
        if xhdr and not request.headers.get("Authorization"):
            # mutate environ so flask-jwt-extended reads it
            request.environ["HTTP_AUTHORIZATION"] = xhdr

    with app.app_context():
        db.create_all()

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5000, debug=True)
