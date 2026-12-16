# HomeoCare REST API Documentation

Base URL (Local): `http://localhost:5000/api`

All protected endpoints require header:
`Authorization: Bearer <access_token>`

## Health
- `GET /health` — Verifies Flask service and MongoDB `ping`.

## Authentication (`/auth`)
- `POST /auth/register` — Register doctor (`full_name`, `email`, `password`, optional clinic fields). Seeds default homeopathic medicine catalogue. Returns `access_token` & `doctor`.
- `POST /auth/login` — Authenticate doctor (`email`, `password`). Returns `access_token` & `doctor`.
- `POST /auth/logout` — Revokes active JWT `jti` in `token_blocklist` (Protected).
- `GET /auth/profile` — Fetch authenticated doctor profile (Protected).
- `PUT /auth/profile` — Update doctor/clinic details (Protected).
- `PUT /auth/change-password` — Change password (`current_password`, `new_password`) (Protected).

## Dashboard (`/dashboard`)
- `GET /dashboard/metrics` — Returns `summary` (total/new/returning patients, today's consultations, upcoming appointments), `monthly_statistics` (6 months), `todays_appointments`, and `recent_activities`.
- `GET /dashboard/audit-logs?limit=50` — Returns doctor-scoped audit log entries.

## Patients (`/patients`)
- `GET /patients?q=<search>&filter=<all|returning|new>` — Search by Patient ID, full name, mobile number, or email.
- `POST /patients` — Register patient. Auto-generates `patient_id` (e.g. `PT-1001`) and backend `registration_date`.
- `GET /patients/<id>` — Returns complete profile (`patient`, `case_takings`, `visits`, `prescriptions`, `appointments`).
- `PUT /patients/<id>` — Update patient fields (`registration_date` is immutable).
- `DELETE /patients/<id>` — Permanently deletes patient and associated clinical records (audit-logged).

## Case Taking (`/case-takings`)
- `GET /case-takings/patient/<patient_id>` — List case-taking records for a patient.
- `POST /case-takings` — Create structured case-taking (`basic_complaints`, `mental_emotional`, `physical_symptoms`, `medical_history`, `doctor_observations`).
- `PUT /case-takings/<id>` — Update case-taking record.
- `DELETE /case-takings/<id>` — Delete case-taking record.

## Visits (`/visits`)
- `GET /visits` — List recent visits for doctor (optional `?patient_id=`).
- `GET /visits/patient/<patient_id>` — Chronological visit timeline for a patient.
- `POST /visits` — Create new consultation visit. Sets `visit_date` from backend automatically; supports `is_historical_correction: true` + `visit_date` + `correction_reason` (audit-logged). Automatically updates patient's `previous_visit_date`, `latest_visit_date`, and `visit_count`.
- `PUT /visits/<id>` — Update consultation notes/vitals; supports `authorized_date_correction: true` + `visit_date` + `correction_reason` (audit-logged).

## Prescriptions (`/prescriptions`) & Medicines (`/medicines`)
- `GET /prescriptions` — List prescriptions (optional `?patient_id=`, `?visit_id=`).
- `POST /prescriptions` — Create prescription with `medicines` array (`medicine_name`, `medicine_type`, `potency`, `dosage`, `frequency`, `duration`, `administration_instructions`), `doctor_notes`, `follow_up_date`.
- `GET /prescriptions/<id>` — Detailed prescription with patient, doctor, and visit context.
- `PUT /prescriptions/<id>` — Update prescription.
- `DELETE /prescriptions/<id>` — Delete prescription.
- `GET /prescriptions/<id>/pdf` — Generates and downloads printable clinical PDF.
- `GET /medicines?q=<search>&medicine_type=<type>` — Search medicine catalogue.
- `POST /medicines`, `PUT /medicines/<id>`, `DELETE /medicines/<id>` — Manage catalogue remedies.

## Appointments (`/appointments`)
- `GET /appointments?status=&date=&month=&patient_id=` — List appointments and prescription follow-up reminders.
- `POST /appointments` — Create appointment.
- `PUT /appointments/<id>` — Update status (`scheduled`, `completed`, `cancelled`), date/time, or notes.
- `DELETE /appointments/<id>` — Delete appointment.

