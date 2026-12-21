from flask import Flask

from app.config import Config, init_db
from app.errors import register_error_handlers
from app.extensions import init_extensions, jwt
from app.middleware import register_middleware
from app.routes import ALL_BLUEPRINTS


def create_app(config_object=Config):
    """Application factory for the HomeoCare Flask REST API."""
    app = Flask(__name__)
    app.config.from_object(config_object)

    init_db(config_object.MONGO_URI, config_object.MONGO_DB_NAME)
    init_extensions(app, config_object)

    for bp in ALL_BLUEPRINTS:
        app.register_blueprint(bp)

    register_middleware(app)
    register_error_handlers(app)

    return app


__all__ = ["create_app", "jwt"]
