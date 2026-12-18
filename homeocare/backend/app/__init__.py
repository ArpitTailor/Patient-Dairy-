from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from app.config import Config, init_db, get_db
from app.routes import ALL_BLUEPRINTS

jwt = JWTManager()


def create_app(config_object=Config):
    """Application factory for the HomeoCare Flask REST API."""
    app = Flask(__name__)
    app.config.from_object(config_object)

    CORS(
        app,
        resources={r"/api/*": {"origins": config_object.CORS_ORIGINS}},
        supports_credentials=True,
    )

    init_db(config_object.MONGO_URI, config_object.MONGO_DB_NAME)
    jwt.init_app(app)

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload):
        db = get_db()
        jti = jwt_payload.get("jti")
        return db.token_blocklist.find_one({"jti": jti}) is not None

    @jwt.revoked_token_loader
    def revoked_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session has been logged out. Please sign in again."}), 401

    @jwt.expired_token_loader
    def expired_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session expired. Please sign in again."}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(reason):
        return jsonify({"error": f"Invalid authentication token: {reason}"}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(reason):
        return jsonify({"error": f"Authentication required: {reason}"}), 401

    for bp in ALL_BLUEPRINTS:
        app.register_blueprint(bp)

    @app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/")
    def index():
        return jsonify(
            {
                "service": "HomeoCare API",
                "status": "running",
                "health": "/api/health",
                "message": "Backend API is live. Deploy homeocare/frontend on Vercel with VITE_API_BASE_URL pointing to /api on this domain.",
            }
        ), 200

    @app.get("/api/health")
    def health_check():
        db = get_db()
        db.command("ping")
        return jsonify({"status": "healthy", "service": "HomeoCare API", "database": "mongodb"}), 200

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "Internal server error."}), 500

    return app

