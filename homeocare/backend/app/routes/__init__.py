from .health_routes import health_bp
from .auth_routes import auth_bp
from .dashboard_routes import dashboard_bp
from .patient_routes import patient_bp
from .case_taking_routes import case_taking_bp
from .visit_routes import visit_bp
from .prescription_routes import prescription_bp, medicine_bp
from .appointment_routes import appointment_bp

ALL_BLUEPRINTS = [
    health_bp,
    auth_bp,
    dashboard_bp,
    patient_bp,
    case_taking_bp,
    visit_bp,
    prescription_bp,
    medicine_bp,
    appointment_bp,
]
