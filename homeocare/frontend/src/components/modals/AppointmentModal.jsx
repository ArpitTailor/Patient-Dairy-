import { useEffect, useState } from "react";
import AnimatedModal from "@/components/ui/AnimatedModal";
import { appointmentAPI, patientAPI, extractErrorMessage } from "@/services";
import { INPUT_CLS, LABEL_CLS } from "@/utils/formatters";

export default function AppointmentModal({
  isOpen,
  onClose,
  patient = null,
  existingAppt = null,
  defaultDate = "",
  onSaved,
}) {
  const isEdit = Boolean(existingAppt?.id);
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("10:30");
  const [appointmentType, setAppointmentType] = useState("Follow-up");
  const [status, setStatus] = useState("scheduled");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [followUpReminder, setFollowUpReminder] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");

    if (!patient && !isEdit) {
      patientAPI
        .list()
        .then((res) => setPatients(res.data.patients || []))
        .catch((err) => setError(extractErrorMessage(err, "Unable to load patient list.")));
    }

    if (existingAppt) {
      setPatientId(existingAppt.patient_id || "");
      setAppointmentDate(existingAppt.appointment_date || "");
      setAppointmentTime(existingAppt.appointment_time || "10:30");
      setAppointmentType(existingAppt.appointment_type || "Follow-up");
      setStatus(existingAppt.status || "scheduled");
      setReason(existingAppt.reason || "");
      setNotes(existingAppt.notes || "");
      setFollowUpReminder(Boolean(existingAppt.follow_up_reminder));
    } else {
      setPatientId(patient?.id || "");
      setAppointmentDate(defaultDate || new Date().toISOString().slice(0, 10));
      setAppointmentTime("10:30");
      setAppointmentType((patient?.visit_count || 0) > 0 ? "Follow-up" : "Consultation");
      setStatus("scheduled");
      setReason("");
      setNotes("");
      setFollowUpReminder(true);
    }
  }, [isOpen, patient, existingAppt, defaultDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!patientId) {
      setError("Please select a patient.");
      return;
    }
    if (!appointmentDate) {
      setError("Appointment date is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        patient_id: patientId,
        appointment_date: appointmentDate,
        appointment_time: appointmentTime,
        appointment_type: appointmentType,
        status,
        reason,
        notes,
        follow_up_reminder: followUpReminder,
      };
      const res = isEdit
        ? await appointmentAPI.update(existingAppt.id, payload)
        : await appointmentAPI.create(payload);

      onSaved?.(res.data.appointment, isEdit);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save appointment."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Update Appointment" : "Schedule Appointment"}
      subtitle="Manage clinic consultation slots and follow-up reminders"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {!patient && !isEdit ? (
          <div>
            <label className={LABEL_CLS}>Patient *</label>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.patient_id} — {p.full_name} ({p.mobile_number})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className={LABEL_CLS}>Patient</label>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm font-semibold">
              {patient?.patient_id || existingAppt?.patient_code} —{" "}
              {patient?.full_name || existingAppt?.patient_name}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLS}>Date *</label>
            <input
              type="date"
              required
              value={appointmentDate}
              onChange={(e) => setAppointmentDate(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Time Slot</label>
            <input
              type="time"
              value={appointmentTime}
              onChange={(e) => setAppointmentTime(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLS}>Appointment Type</label>
            <select
              value={appointmentType}
              onChange={(e) => setAppointmentType(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="First Visit">First Visit</option>
              <option value="Follow-up">Follow-up</option>
              <option value="Consultation">Consultation</option>
              <option value="Review">Review</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Reason / Visit Purpose</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Monthly constitutional review"
            className={INPUT_CLS}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={INPUT_CLS}
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={followUpReminder}
            onChange={(e) => setFollowUpReminder(e.target.checked)}
            className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          Flag in Follow-up Reminders queue
        </label>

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
            {saving ? "Saving..." : isEdit ? "Update Appointment" : "Schedule"}
          </button>
        </div>
      </form>
    </AnimatedModal>
  );
}

