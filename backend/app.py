from flask import Flask
from flask_cors import CORS
from .config import Config
from .extensions import db, jwt
from .routes.admin import admin_bp
from .routes.traveler import traveler_bp
from .routes.public import public_bp
from dotenv import load_dotenv


def create_app(config_class: type = Config) -> Flask:
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app)
    db.init_app(app)
    jwt.init_app(app)

    # Blueprints
    app.register_blueprint(admin_bp, url_prefix="/api/admin")
    app.register_blueprint(traveler_bp, url_prefix="/api/traveler")
    app.register_blueprint(public_bp, url_prefix="/api/public")

    @app.get("/health")
    def health():
        return {"status": "ok"}

    with app.app_context():
        db.create_all()

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5000, debug=True)
