from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from app.config import get_db
from app.utils import parse_object_id

jwt = JWTManager()
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[],
    storage_uri="memory://",
)


def init_extensions(app, config_object):
    """Initialize shared Flask extensions, rate limiter, and JWT revocation lookup."""
    CORS(
        app,
        resources={r"/api/*": {"origins": config_object.CORS_ORIGINS}},
        supports_credentials=True,
    )

    limiter.enabled = not bool(app.config.get("TESTING", False))
    limiter.init_app(app)

    jwt.init_app(app)

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload):
        db = get_db()
        jti = jwt_payload.get("jti")
        if db.token_blocklist.find_one({"jti": jti}) is not None:
            return True

        # Invalidate tokens issued prior to a password change or account deactivation
        try:
            doctor_id = parse_object_id(jwt_payload.get("sub"), "doctor_id")
        except ValueError:
            return True

        doctor = db.doctors.find_one(
            {"_id": doctor_id},
            {"token_version": 1, "is_active": 1},
        )
        if not doctor or not doctor.get("is_active", True):
            return True

        current_tv = int(doctor.get("token_version", 0))
        token_tv = jwt_payload.get("tv")
        if token_tv is None:
            return current_tv > 0
        return int(token_tv) != current_tv
