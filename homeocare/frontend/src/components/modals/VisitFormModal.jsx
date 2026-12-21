import { useEffect, useState } from "react";
import AnimatedModal from "@/components/ui/AnimatedModal";
import { visitAPI, extractErrorMessage } from "@/services";
import { formatDisplayDate, INPUT_CLS, LABEL_CLS } from "@/utils/formatters";
import { Calendar, Clock, ShieldAlert } from "lucide-react";

export default function VisitFormModal({
  isOpen,
  onClose,
  patient,
  existingVisit = null,
  onSaved,
}) {
  const isEdit = Boolean(existingVisit?.id);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [visitType, setVisitType] = useState("Follow-up");
  const [symptomsUpdate, setSymptomsUpdate] = useState("");
  const [observationNotes, setObservationNotes] = useState("");
  const [followUpPlan, setFollowUpPlan] = useState("");
  const [nextFollowUpDate, setNextFollowUpDate] = useState("");
  const [vitals, setVitals] = useState({
    blood_pressure: "",
    pulse: "",
    temperature: "",
    weight: "",
  });

  // Authorized historical date correction
  const [enableHistoricalDate, setEnableHistoricalDate] = useState(false);
  const [visitDate, setVisitDate] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    if (existingVisit) {
      setChiefComplaint(existingVisit.chief_complaint || "");
      setVisitType(existingVisit.visit_type || "Follow-up");
      setSymptomsUpdate(existingVisit.symptoms_update || "");
      setObservationNotes(existingVisit.observation_notes || "");
      setFollowUpPlan(existingVisit.follow_up_plan || "");
      setNextFollowUpDate(existingVisit.next_follow_up_date || "");
      setVitals({
        blood_pressure: existingVisit.vital_signs?.blood_pressure || "",
        pulse: existingVisit.vital_signs?.pulse || "",
        temperature: existingVisit.vital_signs?.temperature || "",
        weight: existingVisit.vital_signs?.weight || "",
      });
      setEnableHistoricalDate(false);
      setVisitDate(
        existingVisit.visit_date
          ? new Date(existingVisit.visit_date).toISOString().slice(0, 10)
          : ""
      );
      setCorrectionReason("");
    } else {
      setChiefComplaint("");
      setVisitType((patient?.visit_count || 0) > 0 ? "Follow-up" : "First Visit");
      setSymptomsUpdate("");
      setObservationNotes("");
      setFollowUpPlan("");
      setNextFollowUpDate("");
      setVitals({ blood_pressure: "", pulse: "", temperature: "", weight: "" });
      setEnableHistoricalDate(false);
      setVisitDate("");
      setCorrectionReason("");
    }
  }, [isOpen, existingVisit, patient]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!chiefComplaint.trim()) {
      setError("Chief complaint / consultation reason is required.");
      return;
    }
    if (enableHistoricalDate && (!visitDate || !correctionReason.trim())) {
      setError("Both historical date and an authorization reason are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        patient_id: patient?.id,
        visit_type: visitType,
        chief_complaint: chiefComplaint,
        symptoms_update: symptomsUpdate,
        observation_notes: observationNotes,
        follow_up_plan: followUpPlan,
        next_follow_up_date: nextFollowUpDate,
        vital_signs: vitals,
      };

      if (enableHistoricalDate) {
        if (isEdit) {
          payload.authorized_date_correction = true;
        } else {
          payload.is_historical_correction = true;
        }
        payload.visit_date = visitDate;
        payload.correction_reason = correctionReason;
      }

      const res = isEdit
        ? await visitAPI.update(existingVisit.id, payload)
        : await visitAPI.create(payload);

      onSaved?.(res.data);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to record consultation visit."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEdit
          ? `Update Consultation Visit #${existingVisit.visit_number}`
          : `New Consultation — ${patient?.full_name || ""}`
      }
      subtitle={
        isEdit
          ? "Update clinical consultation notes (visit dates are protected unless authorized)."
          : "Creates a new visit document in the consultation timeline; previous visits stay preserved."
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Patient Dates Context Banner */}
        {patient && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/70 text-xs">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <div>
                <p className="text-slate-500 dark:text-slate-400">Registered</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  {formatDisplayDate(patient.registration_date, true)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <p className="text-slate-500 dark:text-slate-400">Latest Visit</p>
                <p className="font-bold text-slate-900 dark:text-white">
                  {formatDisplayDate(patient.latest_visit_date, true)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <div>
                <p className="text-slate-500 dark:text-slate-400">Current Visit Date</p>
                <p className="font-bold text-teal-700 dark:text-teal-300">
                  {enableHistoricalDate && visitDate
                    ? formatDisplayDate(visitDate, true)
                    : "Auto (Today - Backend)"}
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLS}>Visit Type</label>
            <select
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="First Visit">First Visit</option>
              <option value="Follow-up">Follow-up</option>
              <option value="Acute Consultation">Acute Consultation</option>
              <option value="Constitutional Review">Constitutional Review</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Next Follow-up Date (optional)</label>
            <input
              type="date"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Chief Complaint / Consultation Reason *</label>
          <textarea
            rows={2}
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            placeholder="Describe presenting complaint or progress since last visit"
            className={INPUT_CLS}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Symptoms Progress &amp; Modalities Update</label>
          <textarea
            rows={2}
            value={symptomsUpdate}
            onChange={(e) => setSymptomsUpdate(e.target.value)}
            placeholder="Changes in intensity, sleep, appetite, mental state..."
            className={INPUT_CLS}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={LABEL_CLS}>BP (mmHg)</label>
            <input
              type="text"
              value={vitals.blood_pressure}
              onChange={(e) =>
                setVitals({ ...vitals, blood_pressure: e.target.value })
              }
              placeholder="120/80"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Pulse (bpm)</label>
            <input
              type="text"
              value={vitals.pulse}
              onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
              placeholder="76"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Temp (°F)</label>
            <input
              type="text"
              value={vitals.temperature}
              onChange={(e) =>
                setVitals({ ...vitals, temperature: e.target.value })
              }
              placeholder="98.6"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Weight (kg)</label>
            <input
              type="text"
              value={vitals.weight}
              onChange={(e) => setVitals({ ...vitals, weight: e.target.value })}
              placeholder="68"
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Doctor Clinical Observations</label>
          <textarea
            rows={2}
            value={observationNotes}
            onChange={(e) => setObservationNotes(e.target.value)}
            placeholder="Physical findings, examination notes"
            className={INPUT_CLS}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Follow-up Plan / Regimen Notes</label>
          <input
            type="text"
            value={followUpPlan}
            onChange={(e) => setFollowUpPlan(e.target.value)}
            placeholder="Diet, lifestyle, or review instructions"
            className={INPUT_CLS}
          />
        </div>

        {/* Authorized Historical Date Correction */}
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-amber-800 dark:text-amber-300">
            <input
              type="checkbox"
              checked={enableHistoricalDate}
              onChange={(e) => setEnableHistoricalDate(e.target.checked)}
              className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
            />
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Authorized Historical Date Entry / Correction (recorded in Audit Logs)
            </span>
          </label>

          {enableHistoricalDate && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className={LABEL_CLS}>Historical Visit Date *</label>
                <input
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Authorization Reason *</label>
                <input
                  type="text"
                  required
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Digitizing clinic register entry"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          )}
        </div>

        <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-semibold rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white shadow-sm disabled:opacity-60"
          >
            {saving
              ? "Saving..."
              : isEdit
              ? "Save Visit Update"
              : "Save Consultation Visit"}
          </button>
        </div>
      </form>
    </AnimatedModal>
  );
}

