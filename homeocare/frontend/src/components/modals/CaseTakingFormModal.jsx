import { useEffect, useState } from "react";
import AnimatedModal from "@/components/ui/AnimatedModal";
import { caseTakingAPI, extractErrorMessage } from "@/services";
import { INPUT_CLS, LABEL_CLS } from "@/utils/formatters";
import { ShieldCheck } from "lucide-react";

const EMPTY_CASE = {
  record_title: "Homeopathic Case Record",
  basic_complaints: {
    main_complaint: "",
    duration: "",
    location: "",
    sensation: "",
    modalities: "",
    associated_symptoms: "",
  },
  mental_emotional: {
    mood: "",
    stress: "",
    sleep_patterns: "",
    emotional_symptoms: "",
  },
  physical_symptoms: {
    appetite: "",
    thirst: "",
    digestion: "",
    perspiration: "",
    sleep: "",
    thermal_preferences: "",
    food_preferences: "",
  },
  medical_history: {
    previous_illnesses: "",
    previous_treatments: "",
    current_medications: "",
    allergies: "",
    family_medical_history: "",
  },
  doctor_observations: {
    clinical_examination: "",
    doctor_notes: "",
    relevant_findings: "",
  },
};

const SECTIONS = [
  { key: "A", label: "A. Basic Complaints" },
  { key: "B", label: "B. Mental & Emotional" },
  { key: "C", label: "C. Physical Generals" },
  { key: "D", label: "D. Medical History" },
  { key: "E", label: "E. Doctor Observations" },
];

export default function CaseTakingFormModal({
  isOpen,
  onClose,
  patientId,
  existingCase = null,
  onSaved,
}) {
  const [form, setForm] = useState(EMPTY_CASE);
  const [activeTab, setActiveTab] = useState("A");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isEdit = Boolean(existingCase?.id);

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setActiveTab("A");
    if (existingCase) {
      setForm({
        record_title: existingCase.record_title || "Homeopathic Case Record",
        basic_complaints: { ...EMPTY_CASE.basic_complaints, ...existingCase.basic_complaints },
        mental_emotional: { ...EMPTY_CASE.mental_emotional, ...existingCase.mental_emotional },
        physical_symptoms: { ...EMPTY_CASE.physical_symptoms, ...existingCase.physical_symptoms },
        medical_history: { ...EMPTY_CASE.medical_history, ...existingCase.medical_history },
        doctor_observations: { ...EMPTY_CASE.doctor_observations, ...existingCase.doctor_observations },
      });
    } else {
      setForm(EMPTY_CASE);
    }
  }, [isOpen, existingCase]);

  const updateSection = (section, field, value) => {
    setForm((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.basic_complaints.main_complaint.trim()) {
      setActiveTab("A");
      setError("Main Complaint in Section A is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, patient_id: patientId };
      const res = isEdit
        ? await caseTakingAPI.update(existingCase.id, payload)
        : await caseTakingAPI.create(payload);
      onSaved?.(res.data.case_taking, isEdit);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to save case-taking record."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Edit Homeopathic Case Taking" : "New Homeopathic Case Taking"}
      subtitle="Structured classical case-taking documentation (Sections A–E)"
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800 px-3.5 py-2.5 text-xs text-sky-800 dark:text-sky-200">
          <ShieldCheck className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>
            Clinical documentation only: fields store patient symptoms and observations without automated diagnosis or remedy recommendations.
          </span>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className={LABEL_CLS}>Case Record Title</label>
          <input
            type="text"
            value={form.record_title}
            onChange={(e) => setForm({ ...form, record_title: e.target.value })}
            className={INPUT_CLS}
          />
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          {SECTIONS.map((sec) => (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveTab(sec.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === sec.key
                  ? "bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {activeTab === "A" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Main Complaint *</label>
              <textarea
                rows={2}
                value={form.basic_complaints.main_complaint}
                onChange={(e) =>
                  updateSection("basic_complaints", "main_complaint", e.target.value)
                }
                placeholder="Primary presenting complaint in patient's words"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Duration</label>
              <input
                type="text"
                value={form.basic_complaints.duration}
                onChange={(e) =>
                  updateSection("basic_complaints", "duration", e.target.value)
                }
                placeholder="e.g. 6 months, 3 years"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Location</label>
              <input
                type="text"
                value={form.basic_complaints.location}
                onChange={(e) =>
                  updateSection("basic_complaints", "location", e.target.value)
                }
                placeholder="Anatomical site & side/extension"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Sensation</label>
              <input
                type="text"
                value={form.basic_complaints.sensation}
                onChange={(e) =>
                  updateSection("basic_complaints", "sensation", e.target.value)
                }
                placeholder="Burning, throbbing, stitching, dull ache..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Modalities (Aggravation / Amelioration)</label>
              <input
                type="text"
                value={form.basic_complaints.modalities}
                onChange={(e) =>
                  updateSection("basic_complaints", "modalities", e.target.value)
                }
                placeholder="< cold air, morning; > warmth, rest"
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Associated / Concomitant Symptoms</label>
              <textarea
                rows={2}
                value={form.basic_complaints.associated_symptoms}
                onChange={(e) =>
                  updateSection("basic_complaints", "associated_symptoms", e.target.value)
                }
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {activeTab === "B" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className={LABEL_CLS}>Mood</label>
              <input
                type="text"
                value={form.mental_emotional.mood}
                onChange={(e) => updateSection("mental_emotional", "mood", e.target.value)}
                placeholder="Calm, anxious, irritable, low mood..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Stress Factors</label>
              <input
                type="text"
                value={form.mental_emotional.stress}
                onChange={(e) => updateSection("mental_emotional", "stress", e.target.value)}
                placeholder="Work, family, grief, overexertion..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Sleep Patterns</label>
              <input
                type="text"
                value={form.mental_emotional.sleep_patterns}
                onChange={(e) =>
                  updateSection("mental_emotional", "sleep_patterns", e.target.value)
                }
                placeholder="Interrupted, unrefreshing, dreams..."
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Patient-Reported Emotional Symptoms</label>
              <textarea
                rows={3}
                value={form.mental_emotional.emotional_symptoms}
                onChange={(e) =>
                  updateSection("mental_emotional", "emotional_symptoms", e.target.value)
                }
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {activeTab === "C" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {[
              ["appetite", "Appetite"],
              ["thirst", "Thirst"],
              ["digestion", "Digestion / Bowels"],
              ["perspiration", "Perspiration"],
              ["sleep", "Sleep Quality / Position"],
              ["thermal_preferences", "Thermal Preferences (Chilly / Hot)"],
              ["food_preferences", "Food Cravings & Aversions"],
            ].map(([field, label]) => (
              <div key={field} className={field === "food_preferences" ? "sm:col-span-2" : ""}>
                <label className={LABEL_CLS}>{label}</label>
                <input
                  type="text"
                  value={form.physical_symptoms[field]}
                  onChange={(e) =>
                    updateSection("physical_symptoms", field, e.target.value)
                  }
                  className={INPUT_CLS}
                />
              </div>
            ))}
          </div>
        )}

        {activeTab === "D" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {[
              ["previous_illnesses", "Previous Illnesses"],
              ["previous_treatments", "Previous Treatments"],
              ["current_medications", "Current Medications"],
              ["allergies", "Allergies"],
              ["family_medical_history", "Family Medical History"],
            ].map(([field, label]) => (
              <div
                key={field}
                className={field === "family_medical_history" ? "sm:col-span-2" : ""}
              >
                <label className={LABEL_CLS}>{label}</label>
                <textarea
                  rows={2}
                  value={form.medical_history[field]}
                  onChange={(e) =>
                    updateSection("medical_history", field, e.target.value)
                  }
                  className={INPUT_CLS}
                />
              </div>
            ))}
          </div>
        )}

        {activeTab === "E" && (
          <div className="space-y-4 pt-1">
            <div>
              <label className={LABEL_CLS}>Clinical Examination</label>
              <textarea
                rows={2}
                value={form.doctor_observations.clinical_examination}
                onChange={(e) =>
                  updateSection("doctor_observations", "clinical_examination", e.target.value)
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Doctor Notes</label>
              <textarea
                rows={3}
                value={form.doctor_observations.doctor_notes}
                onChange={(e) =>
                  updateSection("doctor_observations", "doctor_notes", e.target.value)
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Relevant Findings / Reports</label>
              <textarea
                rows={2}
                value={form.doctor_observations.relevant_findings}
                onChange={(e) =>
                  updateSection("doctor_observations", "relevant_findings", e.target.value)
                }
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        <div className="pt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
          <div className="flex gap-2">
            {activeTab !== "A" && (
              <button
                type="button"
                onClick={() => {
                  const idx = SECTIONS.findIndex((s) => s.key === activeTab);
                  if (idx > 0) setActiveTab(SECTIONS[idx - 1].key);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                Previous Section
              </button>
            )}
            {activeTab !== "E" && (
              <button
                type="button"
                onClick={() => {
                  const idx = SECTIONS.findIndex((s) => s.key === activeTab);
                  if (idx < SECTIONS.length - 1) setActiveTab(SECTIONS[idx + 1].key);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Next Section
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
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
              {saving ? "Saving..." : isEdit ? "Update Case Record" : "Save Case Record"}
            </button>
          </div>
        </div>
      </form>
    </AnimatedModal>
  );
}

