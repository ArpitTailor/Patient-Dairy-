import { useEffect, useState } from "react";
import { Plus, Trash2, Search, ShieldCheck } from "lucide-react";
import AnimatedModal from "@/components/ui/AnimatedModal";
import {
  medicineAPI,
  patientAPI,
  prescriptionAPI,
  visitAPI,
  extractErrorMessage,
} from "@/services";
import { INPUT_CLS, LABEL_CLS } from "@/utils/formatters";

const EMPTY_MED = {
  medicine_name: "",
  medicine_type: "Dilution",
  potency: "30C",
  dosage: "4 globules",
  frequency: "BD (Twice daily)",
  duration: "15 days",
  administration_instructions: "30 mins before meals",
};

const MEDICINE_TYPES = [
  "Dilution",
  "Mother Tincture (Q)",
  "Trituration",
  "Globules",
  "Biochemic",
  "Drops",
  "Syrup",
  "Ointment",
];

const POTENCIES = [
  "Q",
  "3X",
  "6X",
  "12X",
  "6C",
  "12C",
  "30C",
  "200C",
  "1M",
  "10M",
  "50M",
  "CM",
  "LM1",
  "LM2",
];

export default function PrescriptionModal({
  isOpen,
  onClose,
  patient = null,
  visitId = "",
  existingRx = null,
  onSaved,
}) {
  const isEdit = Boolean(existingRx?.id);

  const [patients, setPatients] = useState([]);
  const [visits, setVisits] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [activeMedIdx, setActiveMedIdx] = useState(null);

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedVisitId, setSelectedVisitId] = useState("");
  const [complaintsSummary, setComplaintsSummary] = useState("");
  const [prescriptionDate, setPrescriptionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [followUpDate, setFollowUpDate] = useState("");
  const [doctorNotes, setDoctorNotes] = useState("");
  const [medicines, setMedicines] = useState([{ ...EMPTY_MED }]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setActiveMedIdx(null);

    medicineAPI
      .list()
      .then((res) => setCatalogue(res.data.medicines || []))
      .catch((err) => setError(extractErrorMessage(err, "Unable to load medicine catalogue.")));

    if (!patient) {
      patientAPI
        .list()
        .then((res) => setPatients(res.data.patients || []))
        .catch((err) => setError(extractErrorMessage(err, "Unable to load patient list.")));
    }

    if (existingRx) {
      setSelectedPatientId(existingRx.patient_id || patient?.id || "");
      setSelectedVisitId(existingRx.visit_id || "");
      setComplaintsSummary(existingRx.complaints_summary || "");
      setPrescriptionDate(
        existingRx.prescription_date
          ? new Date(existingRx.prescription_date).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10)
      );
      setFollowUpDate(existingRx.follow_up_date || "");
      setDoctorNotes(existingRx.doctor_notes || "");
      setMedicines(
        existingRx.medicines?.length ? existingRx.medicines : [{ ...EMPTY_MED }]
      );
    } else {
      setSelectedPatientId(patient?.id || "");
      setSelectedVisitId(visitId || "");
      setComplaintsSummary("");
      setPrescriptionDate(new Date().toISOString().slice(0, 10));
      setFollowUpDate("");
      setDoctorNotes("");
      setMedicines([{ ...EMPTY_MED }]);
    }
  }, [isOpen, patient, visitId, existingRx]);

  useEffect(() => {
    if (!isOpen || !selectedPatientId) {
      setVisits([]);
      return;
    }
    visitAPI
      .listByPatient(selectedPatientId)
      .then((res) => setVisits(res.data.visits || []))
      .catch(() => setVisits([]));
  }, [isOpen, selectedPatientId]);

  const updateMedicine = (idx, field, val) => {
    setMedicines((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  };

  const selectCatalogueMedicine = (idx, item) => {
    setMedicines((prev) =>
      prev.map((m, i) =>
        i === idx
          ? {
              ...m,
              medicine_name: item.name,
              medicine_type: item.medicine_type || m.medicine_type,
              potency: item.default_potency || m.potency,
            }
          : m
      )
    );
    setActiveMedIdx(null);
  };

  const addMedicineRow = () => {
    setMedicines((prev) => [...prev, { ...EMPTY_MED }]);
  };

  const removeMedicineRow = (idx) => {
    if (medicines.length === 1) return;
    setMedicines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!selectedPatientId) {
      setError("Please select a patient.");
      return;
    }
    if (medicines.some((m) => !m.medicine_name.trim())) {
      setError("Every medicine row must have a Medicine Name.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        patient_id: selectedPatientId,
        visit_id: selectedVisitId || null,
        complaints_summary: complaintsSummary,
        prescription_date: prescriptionDate,
        follow_up_date: followUpDate,
        doctor_notes: doctorNotes,
        medicines,
      };
      const res = isEdit
        ? await prescriptionAPI.update(existingRx.id, payload)
        : await prescriptionAPI.create(payload);

      onSaved?.(res.data.prescription, isEdit);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save prescription."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Edit Homeopathic Prescription" : "New Homeopathic Prescription"}
      subtitle="Search your medicine catalogue or enter custom homeopathic remedies"
      maxWidth="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center gap-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800 px-3.5 py-2.5 text-xs text-teal-800 dark:text-teal-200">
          <ShieldCheck className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>
            Clinical Control: All medicines, potencies, and dosages are chosen solely by the treating doctor.
          </span>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {!patient && !isEdit ? (
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Patient *</label>
              <select
                required
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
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
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Patient</label>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {patient?.patient_id || existingRx?.patient_code} —{" "}
                {patient?.full_name || existingRx?.patient_name || "Selected Patient"}
              </div>
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Prescription Date</label>
            <input
              type="date"
              value={prescriptionDate}
              onChange={(e) => setPrescriptionDate(e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Follow-up Date</label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLS}>Linked Consultation Visit (optional)</label>
            <select
              value={selectedVisitId}
              onChange={(e) => setSelectedVisitId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">None / General Prescription</option>
              {visits.map((v) => (
                <option key={v.id} value={v.id}>
                  Visit #{v.visit_number} —{" "}
                  {new Date(v.visit_date).toLocaleDateString("en-IN")} (
                  {v.chief_complaint?.slice(0, 35)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Complaints Summary (for Rx PDF)</label>
            <input
              type="text"
              value={complaintsSummary}
              onChange={(e) => setComplaintsSummary(e.target.value)}
              placeholder="e.g. Allergic rhinitis, morning sneezing"
              className={INPUT_CLS}
            />
          </div>
        </div>

        {/* Medicines Builder */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Prescribed Medicines ({medicines.length})
            </h3>
            <button
              type="button"
              onClick={addMedicineRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Medicine
            </button>
          </div>

          <div className="space-y-3">
            {medicines.map((med, idx) => {
              const query = med.medicine_name.trim().toLowerCase();
              const matches =
                activeMedIdx === idx
                  ? catalogue
                      .filter(
                        (c) =>
                          !query ||
                          c.name.toLowerCase().includes(query) ||
                          (c.category || "").toLowerCase().includes(query)
                      )
                      .slice(0, 8)
                  : [];

              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Medicine #{idx + 1}
                    </span>
                    {medicines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMedicineRow(idx)}
                        className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg"
                        title="Remove medicine"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="sm:col-span-2 relative">
                      <label className={LABEL_CLS}>Medicine Name *</label>
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          required
                          value={med.medicine_name}
                          onFocus={() => setActiveMedIdx(idx)}
                          onBlur={() => setTimeout(() => setActiveMedIdx(null), 180)}
                          onChange={(e) => {
                            setActiveMedIdx(idx);
                            updateMedicine(idx, "medicine_name", e.target.value);
                          }}
                          placeholder="Type to search catalogue (e.g. Arsenicum Album)"
                          className={`${INPUT_CLS} pl-9`}
                        />
                      </div>
                      {matches.length > 0 && (
                        <div className="absolute z-30 mt-1 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl max-h-48 overflow-y-auto">
                          {matches.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onMouseDown={() => selectCatalogueMedicine(idx, item)}
                              className="w-full text-left px-3.5 py-2 text-xs hover:bg-teal-50 dark:hover:bg-slate-800 flex items-center justify-between"
                            >
                              <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {item.name}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {item.medicine_type} · {item.default_potency}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Medicine Type</label>
                      <select
                        value={med.medicine_type}
                        onChange={(e) =>
                          updateMedicine(idx, "medicine_type", e.target.value)
                        }
                        className={INPUT_CLS}
                      >
                        {MEDICINE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Potency</label>
                      <input
                        list={`potencies-${idx}`}
                        value={med.potency}
                        onChange={(e) => updateMedicine(idx, "potency", e.target.value)}
                        placeholder="e.g. 30C, 200C, 1M"
                        className={INPUT_CLS}
                      />
                      <datalist id={`potencies-${idx}`}>
                        {POTENCIES.map((p) => (
                          <option key={p} value={p} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Dosage</label>
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) => updateMedicine(idx, "dosage", e.target.value)}
                        placeholder="e.g. 4 globules, 10 drops"
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Frequency</label>
                      <input
                        type="text"
                        value={med.frequency}
                        onChange={(e) => updateMedicine(idx, "frequency", e.target.value)}
                        placeholder="e.g. BD, TDS, OD"
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Duration</label>
                      <input
                        type="text"
                        value={med.duration}
                        onChange={(e) => updateMedicine(idx, "duration", e.target.value)}
                        placeholder="e.g. 15 days"
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Administration Instructions</label>
                      <input
                        type="text"
                        value={med.administration_instructions}
                        onChange={(e) =>
                          updateMedicine(
                            idx,
                            "administration_instructions",
                            e.target.value
                          )
                        }
                        placeholder="e.g. Empty stomach"
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Doctor Notes &amp; Regimen Advice</label>
          <textarea
            rows={2}
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
            placeholder="Dietary precautions, coffee/camphor spacing, follow-up instructions..."
            className={INPUT_CLS}
          />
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
            {saving ? "Saving..." : isEdit ? "Update Prescription" : "Save Prescription"}
          </button>
        </div>
      </form>
    </AnimatedModal>
  );
}

