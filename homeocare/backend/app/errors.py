from flask import jsonify

from app.extensions import jwt


def register_error_handlers(app):
    """Register consistent JSON handlers for HTTP, rate-limit, and JWT errors."""

    @jwt.revoked_token_loader
    def revoked_token_callback(_jwt_header, _jwt_payload):
        return (
            jsonify({"error": "Session has been revoked or logged out. Please sign in again."}),
            401,
        )

    @jwt.expired_token_loader
    def expired_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session expired. Please sign in again."}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(reason):
        return jsonify({"error": f"Invalid authentication token: {reason}"}), 401

    @jwt.unauthorized_loader
    def missing_token_callback(reason):
        return jsonify({"error": f"Authentication required: {reason}"}), 401

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(413)
    def payload_too_large(_err):
        return jsonify({"error": "Request payload exceeds the allowed size limit."}), 413

    @app.errorhandler(429)
    def rate_limit_exceeded(_err):
        return jsonify({"error": "Too many requests. Please wait a moment and try again."}), 429

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "Internal server error."}), 500
