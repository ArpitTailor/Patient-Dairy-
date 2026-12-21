import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  FileText,
  Plus,
  Stethoscope,
  ClipboardList,
  CalendarClock,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  ShieldAlert,
  Download,
  Eye,
  Trash2,
} from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PatientFormModal from "@/components/modals/PatientFormModal";
import CaseTakingFormModal from "@/components/modals/CaseTakingFormModal";
import VisitFormModal from "@/components/modals/VisitFormModal";
import PrescriptionModal from "@/components/modals/PrescriptionModal";
import PrescriptionPreviewModal from "@/components/modals/PrescriptionPreviewModal";
import AppointmentModal from "@/components/modals/AppointmentModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  patientAPI,
  prescriptionAPI,
  caseTakingAPI,
  appointmentAPI,
  extractErrorMessage,
} from "@/services";
import { useToast } from "@/context/ToastContext";
import { formatDisplayDate } from "@/utils/formatters";

const TABS = [
  { key: "timeline", label: "Consultation Timeline", icon: Stethoscope },
  { key: "cases", label: "Case Taking (A–E)", icon: ClipboardList },
  { key: "prescriptions", label: "Prescription History", icon: FileText },
  { key: "appointments", label: "Follow-ups & Appts", icon: CalendarClock },
];

export default function PatientProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("timeline");

  const [editPatientOpen, setEditPatientOpen] = useState(false);
  const [caseModal, setCaseModal] = useState({ open: false, existing: null });
  const [visitModal, setVisitModal] = useState({ open: false, existing: null });
  const [rxModal, setRxModal] = useState({ open: false, visitId: "", existing: null });
  const [previewRxId, setPreviewRxId] = useState(null);
  const [apptModal, setApptModal] = useState({ open: false, existing: null });
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const loadProfile = () => {
    setLoading(true);
    patientAPI
      .get(id)
      .then((res) => setProfile(res.data))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProfile();
  }, [id]);

  const handleDownloadPdf = async (rxId, patientCode) => {
    try {
      const res = await prescriptionAPI.downloadPdf(rxId);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `HomeoCare_Rx_${patientCode || "patient"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to download prescription PDF."));
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.type === "case") {
      await caseTakingAPI.remove(deleteConfirm.id);
    } else if (deleteConfirm.type === "rx") {
      await prescriptionAPI.remove(deleteConfirm.id);
    } else if (deleteConfirm.type === "appt") {
      await appointmentAPI.remove(deleteConfirm.id);
    }
    setDeleteConfirm(null);
    loadProfile();
  };

  if (loading && !profile) {
    return <LoadingSpinner label="Loading complete patient clinical profile..." />;
  }

  if (!profile?.patient) {
    return (
      <AnimatedPage className="py-16 text-center space-y-3">
        <p className="text-lg font-bold">Patient record not found</p>
        <button
          type="button"
          onClick={() => navigate("/patients")}
          className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold"
        >
          Back to Patients
        </button>
      </AnimatedPage>
    );
  }

  const { patient, case_takings = [], visits = [], prescriptions = [], appointments = [] } = profile;

  return (
    <AnimatedPage className="space-y-6">
      {/* Top Breadcrumb & Primary Clinical Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate("/patients")}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-600 w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Patient Registry
        </button>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setVisitModal({ open: true, existing: null })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Consultation
          </button>
          <button
            type="button"
            onClick={() => setCaseModal({ open: true, existing: null })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ClipboardList className="w-4 h-4 text-teal-600" />
            Add Case Taking
          </button>
          <button
            type="button"
            onClick={() => setRxModal({ open: true, visitId: "", existing: null })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileText className="w-4 h-4 text-sky-600" />
            New Prescription
          </button>
          <button
            type="button"
            onClick={() => setApptModal({ open: true, existing: null })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <CalendarClock className="w-4 h-4 text-indigo-600" />
            Schedule Follow-up
          </button>
        </div>
      </div>

      {/* Patient Hero Summary Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 text-white font-extrabold text-xl flex items-center justify-center shrink-0 shadow-sm">
              {patient.full_name?.[0]?.toUpperCase() || "P"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {patient.full_name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-xs font-bold">
                  {patient.patient_id}
                </span>
                {patient.visit_count > 1 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 text-xs font-semibold">
                    Returning Patient ({patient.visit_count} visits)
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  <strong>Age / Gender:</strong>{" "}
                  {patient.age !== null && patient.age !== undefined ? `${patient.age} yrs` : "—"} ·{" "}
                  {patient.gender}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {patient.mobile_number}
                </span>
                {patient.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {patient.email}
                  </span>
                )}
                {patient.occupation && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    {patient.occupation}
                  </span>
                )}
              </div>
              {patient.address && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {patient.address}
                  {patient.emergency_contact
                    ? ` · Emergency Contact: ${patient.emergency_contact}`
                    : ""}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditPatientOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 w-fit"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Personal Info
          </button>
        </div>

        {/* Registration, Previous Visit, Latest Visit Dates Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-3.5 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 shadow-sm">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Registration Date
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {formatDisplayDate(patient.registration_date, true)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 p-3.5 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Previous Visit Date
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {patient.previous_visit_date
                  ? formatDisplayDate(patient.previous_visit_date, true)
                  : "—"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 p-3.5 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Latest Visit Date
              </p>
              <p className="text-sm font-bold text-teal-700 dark:text-teal-300">
                {patient.latest_visit_date
                  ? formatDisplayDate(patient.latest_visit_date, true)
                  : "No consultations yet"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Clinical Workspace Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === key
                ? "bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Chronological Consultation Timeline */}
      {activeTab === "timeline" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Chronological Consultation Timeline
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every consultation is preserved as a separate document in the visits collection
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVisitModal({ open: true, existing: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-100"
            >
              <Plus className="w-4 h-4" />
              New Consultation
            </button>
          </div>

          {visits.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No consultation visits recorded yet. Click &ldquo;New Consultation&rdquo; to log the first visit.
            </div>
          ) : (
            <div className="relative pl-6 border-l-2 border-teal-200 dark:border-teal-800 space-y-6">
              {visits.map((visit) => (
                <div key={visit.id} className="relative">
                  <span className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full bg-teal-600 ring-4 ring-white dark:ring-slate-900" />
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-teal-600 text-white text-xs font-bold">
                          Visit #{visit.visit_number}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatDisplayDate(visit.visit_date, true)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                          {visit.visit_type}
                        </span>
                        {visit.is_historical_correction && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                            <ShieldAlert className="w-3 h-3" />
                            Historical Entry ({visit.correction_reason})
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRxModal({ open: true, visitId: visit.id, existing: null })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-600 hover:bg-sky-50"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Prescribe
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisitModal({ open: true, existing: visit })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      </div>
                    </div>

                    <div className="text-sm text-slate-800 dark:text-slate-200 space-y-1.5">
                      <p>
                        <strong>Chief Complaint:</strong> {visit.chief_complaint}
                      </p>
                      {visit.symptoms_update && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>Symptoms Update:</strong> {visit.symptoms_update}
                        </p>
                      )}
                      {visit.observation_notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>Clinical Observations:</strong> {visit.observation_notes}
                        </p>
                      )}
                      {visit.follow_up_plan && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>Follow-up Plan:</strong> {visit.follow_up_plan}
                        </p>
                      )}
                    </div>

                    {(visit.vital_signs?.blood_pressure ||
                      visit.vital_signs?.pulse ||
                      visit.vital_signs?.temperature ||
                      visit.vital_signs?.weight) && (
                      <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-500">
                        {visit.vital_signs.blood_pressure && (
                          <span>BP: {visit.vital_signs.blood_pressure}</span>
                        )}
                        {visit.vital_signs.pulse && (
                          <span>Pulse: {visit.vital_signs.pulse} bpm</span>
                        )}
                        {visit.vital_signs.temperature && (
                          <span>Temp: {visit.vital_signs.temperature}°F</span>
                        )}
                        {visit.vital_signs.weight && (
                          <span>Weight: {visit.vital_signs.weight} kg</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Homeopathic Case Taking */}
      {activeTab === "cases" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Homeopathic Case-Taking Records</h2>
            <button
              type="button"
              onClick={() => setCaseModal({ open: true, existing: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              New Case Record
            </button>
          </div>

          {case_takings.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-500">
              No case-taking records documented yet.
            </div>
          ) : (
            case_takings.map((ct) => (
              <div
                key={ct.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      {ct.record_title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Recorded on {formatDisplayDate(ct.created_at, true)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCaseModal({ open: true, existing: ct })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          type: "case",
                          id: ct.id,
                          label: ct.record_title,
                        })
                      }
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
                    <p className="font-bold text-teal-700 dark:text-teal-400">
                      A. Basic Complaints
                    </p>
                    <p><strong>Main:</strong> {ct.basic_complaints?.main_complaint || "—"}</p>
                    <p><strong>Duration:</strong> {ct.basic_complaints?.duration || "—"}</p>
                    <p><strong>Location:</strong> {ct.basic_complaints?.location || "—"}</p>
                    <p><strong>Sensation:</strong> {ct.basic_complaints?.sensation || "—"}</p>
                    <p><strong>Modalities:</strong> {ct.basic_complaints?.modalities || "—"}</p>
                    <p><strong>Associated:</strong> {ct.basic_complaints?.associated_symptoms || "—"}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
                    <p className="font-bold text-sky-700 dark:text-sky-400">
                      B. Mental &amp; Emotional History
                    </p>
                    <p><strong>Mood:</strong> {ct.mental_emotional?.mood || "—"}</p>
                    <p><strong>Stress:</strong> {ct.mental_emotional?.stress || "—"}</p>
                    <p><strong>Sleep Patterns:</strong> {ct.mental_emotional?.sleep_patterns || "—"}</p>
                    <p><strong>Emotional Symptoms:</strong> {ct.mental_emotional?.emotional_symptoms || "—"}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
                    <p className="font-bold text-indigo-700 dark:text-indigo-400">
                      C. Physical Symptoms
                    </p>
                    <p><strong>Appetite:</strong> {ct.physical_symptoms?.appetite || "—"}</p>
                    <p><strong>Thirst:</strong> {ct.physical_symptoms?.thirst || "—"}</p>
                    <p><strong>Digestion:</strong> {ct.physical_symptoms?.digestion || "—"}</p>
                    <p><strong>Perspiration:</strong> {ct.physical_symptoms?.perspiration || "—"}</p>
                    <p><strong>Sleep:</strong> {ct.physical_symptoms?.sleep || "—"}</p>
                    <p><strong>Thermals:</strong> {ct.physical_symptoms?.thermal_preferences || "—"}</p>
                    <p><strong>Food Preferences:</strong> {ct.physical_symptoms?.food_preferences || "—"}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
                    <p className="font-bold text-amber-700 dark:text-amber-400">
                      D. Medical History &amp; E. Observations
                    </p>
                    <p><strong>Past Illness:</strong> {ct.medical_history?.previous_illnesses || "—"}</p>
                    <p><strong>Treatments:</strong> {ct.medical_history?.previous_treatments || "—"}</p>
                    <p><strong>Medications:</strong> {ct.medical_history?.current_medications || "—"}</p>
                    <p><strong>Allergies:</strong> {ct.medical_history?.allergies || "—"}</p>
                    <p><strong>Family History:</strong> {ct.medical_history?.family_medical_history || "—"}</p>
                    <p className="pt-1 border-t border-slate-200 dark:border-slate-700">
                      <strong>Examination:</strong> {ct.doctor_observations?.clinical_examination || "—"}
                    </p>
                    <p><strong>Doctor Notes:</strong> {ct.doctor_observations?.doctor_notes || "—"}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: Prescriptions */}
      {activeTab === "prescriptions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Prescription History</h2>
            <button
              type="button"
              onClick={() => setRxModal({ open: true, visitId: "", existing: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              New Prescription
            </button>
          </div>

          {prescriptions.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-500">
              No prescriptions issued for this patient yet.
            </div>
          ) : (
            <div className="space-y-4">
              {prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Prescription — {formatDisplayDate(rx.prescription_date, true)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Follow-up:{" "}
                        {rx.follow_up_date
                          ? formatDisplayDate(rx.follow_up_date, true)
                          : "Not set"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewRxId(rx.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(rx.id, patient.patient_id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100"
                      >
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setRxModal({ open: true, visitId: "", existing: rx })}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({
                            type: "rx",
                            id: rx.id,
                            label: "this prescription",
                          })
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {rx.medicines?.map((m, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                      >
                        <p className="font-bold text-slate-900 dark:text-white">
                          {m.medicine_name}{" "}
                          <span className="text-teal-600 dark:text-teal-400">
                            ({m.potency})
                          </span>
                        </p>
                        <p className="text-slate-500 mt-0.5">
                          {m.medicine_type} · {m.dosage} · {m.frequency} · {m.duration}
                        </p>
                        {m.administration_instructions && (
                          <p className="text-slate-500 italic mt-0.5">
                            {m.administration_instructions}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Follow-ups & Appointments */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Follow-up &amp; Appointment History</h2>
            <button
              type="button"
              onClick={() => setApptModal({ open: true, existing: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Schedule Appointment
            </button>
          </div>

          {appointments.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-500">
              No appointments scheduled for this patient yet.
            </div>
          ) : (
            <div className="space-y-3">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold">
                      {formatDisplayDate(appt.appointment_date, true)} at{" "}
                      {appt.appointment_time}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {appt.appointment_type} {appt.reason ? `· ${appt.reason}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                        appt.status === "completed"
                          ? "bg-emerald-100 text-emerald-700"
                          : appt.status === "cancelled"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-sky-100 text-sky-700"
                      }`}
                    >
                      {appt.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setApptModal({ open: true, existing: appt })}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          type: "appt",
                          id: appt.id,
                          label: "this appointment",
                        })
                      }
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <PatientFormModal
        isOpen={editPatientOpen}
        onClose={() => setEditPatientOpen(false)}
        patient={patient}
        onSaved={() => loadProfile()}
      />
      <CaseTakingFormModal
        isOpen={caseModal.open}
        onClose={() => setCaseModal({ open: false, existing: null })}
        patientId={patient.id}
        existingCase={caseModal.existing}
        onSaved={() => loadProfile()}
      />
      <VisitFormModal
        isOpen={visitModal.open}
        onClose={() => setVisitModal({ open: false, existing: null })}
        patient={patient}
        existingVisit={visitModal.existing}
        onSaved={() => loadProfile()}
      />
      <PrescriptionModal
        isOpen={rxModal.open}
        onClose={() => setRxModal({ open: false, visitId: "", existing: null })}
        patient={patient}
        visitId={rxModal.visitId}
        existingRx={rxModal.existing}
        onSaved={() => loadProfile()}
      />
      <PrescriptionPreviewModal
        isOpen={Boolean(previewRxId)}
        onClose={() => setPreviewRxId(null)}
        prescriptionId={previewRxId}
      />
      <AppointmentModal
        isOpen={apptModal.open}
        onClose={() => setApptModal({ open: false, existing: null })}
        patient={patient}
        existingAppt={apptModal.existing}
        onSaved={() => loadProfile()}
      />
      <ConfirmDialog
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={executeDelete}
        title="Confirm Deletion"
        message={`Are you sure you want to delete ${deleteConfirm?.label}?`}
      />
    </AnimatedPage>
  );
}

