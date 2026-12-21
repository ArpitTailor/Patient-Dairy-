import { useEffect, useState } from "react";
import AnimatedModal from "@/components/ui/AnimatedModal";
import { patientAPI, extractErrorMessage } from "@/services";
import { computeAgeFromDob, INPUT_CLS, LABEL_CLS } from "@/utils/formatters";

const EMPTY_FORM = {
  patient_id: "",
  full_name: "",
  date_of_birth: "",
  age: "",
  gender: "Female",
  mobile_number: "",
  email: "",
  address: "",
  occupation: "",
  emergency_contact: "",
};

export default function PatientFormModal({
  isOpen,
  onClose,
  patient = null,
  onSaved,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isEdit = Boolean(patient?.id);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    if (patient) {
      setForm({
        patient_id: patient.patient_id || "",
        full_name: patient.full_name || "",
        date_of_birth: patient.date_of_birth || "",
        age: patient.age ?? "",
        gender: patient.gender || "Female",
        mobile_number: patient.mobile_number || "",
        email: patient.email || "",
        address: patient.address || "",
        occupation: patient.occupation || "",
        emergency_contact: patient.emergency_contact || "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, patient]);

  const handleDobChange = (dob) => {
    const calculated = computeAgeFromDob(dob);
    setForm((prev) => ({
      ...prev,
      date_of_birth: dob,
      age: calculated !== "" ? calculated : prev.age,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.full_name.trim()) {
      setError("Full Name is required.");
      return;
    }
    if (!form.mobile_number.trim()) {
      setError("Mobile Number is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form };
      if (!isEdit && !payload.patient_id.trim()) {
        delete payload.patient_id;
      }
      const res = isEdit
        ? await patientAPI.update(patient.id, payload)
        : await patientAPI.create(payload);
      onSaved?.(res.data.patient, isEdit);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to save patient record."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Patient — ${patient.patient_id}` : "Register New Patient"}
      subtitle={
        isEdit
          ? "Personal information update (registration date remains preserved)."
          : "Unique Patient ID and Registration Date are automatically generated."
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLS}>
              Unique Patient ID{" "}
              <span className="font-normal text-slate-400">(auto if blank)</span>
            </label>
            <input
              type="text"
              value={form.patient_id}
              disabled={isEdit}
              onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
              placeholder="e.g. PT-1001"
              className={`${INPUT_CLS} ${isEdit ? "opacity-60 cursor-not-allowed" : ""}`}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Full Name *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Patient full name"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Date of Birth</label>
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => handleDobChange(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Age (yrs)</label>
              <input
                type="number"
                min="0"
                max="130"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                placeholder="Auto"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Mobile Number *</label>
            <input
              type="tel"
              required
              value={form.mobile_number}
              onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
              placeholder="+91 9876543210"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Email Address</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="patient@example.com"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Occupation (optional)</label>
            <input
              type="text"
              value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
              placeholder="e.g. Teacher, Engineer"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Emergency Contact (optional)</label>
            <input
              type="tel"
              value={form.emergency_contact}
              onChange={(e) =>
                setForm({ ...form, emergency_contact: e.target.value })
              }
              placeholder="Relative phone number"
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Residential Address</label>
          <textarea
            rows={2}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="Street, locality, city, PIN"
            className={INPUT_CLS}
          />
        </div>

        <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-semibold rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white shadow-sm disabled:opacity-60"
          >
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Register Patient"}
          </button>
        </div>
      </form>
    </AnimatedModal>
  );
}

