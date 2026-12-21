import { useEffect, useState } from "react";
import { Plus, Search, Edit3, Trash2, Pill } from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import AnimatedModal from "@/components/ui/AnimatedModal";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { medicineAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { INPUT_CLS, LABEL_CLS } from "@/utils/formatters";

const EMPTY_MED = {
  name: "",
  medicine_type: "Dilution",
  default_potency: "30C",
  category: "General",
  notes: "",
};

export default function MedicinesPage() {
  const toast = useToast();
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 250);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_MED);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadMedicines = () => {
    setLoading(true);
    medicineAPI
      .list(debounced.trim() ? { q: debounced.trim() } : {})
      .then((res) => setMedicines(res.data.medicines || []))
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load medicine catalogue.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMedicines();
  }, [debounced]);

  const openModal = (item = null) => {
    setError("");
    setEditing(item);
    setForm(
      item
        ? {
            name: item.name || "",
            medicine_type: item.medicine_type || "Dilution",
            default_potency: item.default_potency || "30C",
            category: item.category || "General",
            notes: item.notes || "",
          }
        : EMPTY_MED
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (editing) {
        await medicineAPI.update(editing.id, form);
      } else {
        await medicineAPI.create(form);
      }
      setModalOpen(false);
      loadMedicines();
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to save medicine."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await medicineAPI.remove(deleteTarget.id);
    setDeleteTarget(null);
    loadMedicines();
  };

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Homeopathic Medicine Catalogue
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Searchable clinic remedy library available during prescription authoring
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Medicine
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search remedies by name, category, or potency..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading medicine catalogue..." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {medicines.map((med) => (
            <div
              key={med.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
                      <Pill className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        {med.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {med.medicine_type} · Default{" "}
                        <span className="font-semibold text-teal-600 dark:text-teal-400">
                          {med.default_potency}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
                {med.category && (
                  <span className="inline-block mt-3 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {med.category}
                  </span>
                )}
                {med.notes && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {med.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => openModal(med)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(med)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatedModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Catalogue Medicine" : "Add Medicine to Catalogue"}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
          <div>
            <label className={LABEL_CLS}>Medicine Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Medicine Type</label>
              <select
                value={form.medicine_type}
                onChange={(e) =>
                  setForm({ ...form, medicine_type: e.target.value })
                }
                className={INPUT_CLS}
              >
                <option value="Dilution">Dilution</option>
                <option value="Mother Tincture (Q)">Mother Tincture (Q)</option>
                <option value="Trituration">Trituration</option>
                <option value="Biochemic">Biochemic</option>
                <option value="Globules">Globules</option>
                <option value="Drops">Drops</option>
                <option value="Ointment">Ointment</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Default Potency</label>
              <input
                type="text"
                value={form.default_potency}
                onChange={(e) =>
                  setForm({ ...form, default_potency: e.target.value })
                }
                placeholder="30C, 200C, 6X, Q"
                className={INPUT_CLS}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLS}>Clinical Category</label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Clinician Notes (optional)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-teal-600 text-white"
            >
              {saving ? "Saving..." : "Save Medicine"}
            </button>
          </div>
        </form>
      </AnimatedModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Medicine"
        message={`Remove ${deleteTarget?.name} from your clinic catalogue?`}
      />
    </AnimatedPage>
  );
}

