import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Search,
  UserPlus,
  Edit3,
  Trash2,
  Eye,
  Stethoscope,
  Phone,
  Calendar,
} from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PatientFormModal from "@/components/modals/PatientFormModal";
import VisitFormModal from "@/components/modals/VisitFormModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { patientAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { formatDisplayDate } from "@/utils/formatters";

export default function PatientsPage() {
  const toast = useToast();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const debouncedSearch = useDebounce(search, 250);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [visitPatient, setVisitPatient] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPatients = () => {
    setLoading(true);
    const params = {};
    if (debouncedSearch.trim()) params.q = debouncedSearch.trim();
    if (filter !== "all") params.filter = filter;

    patientAPI
      .list(params)
      .then((res) => setPatients(res.data.patients || []))
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load patients.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPatients();
  }, [debouncedSearch, filter]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await patientAPI.remove(deleteTarget.id);
      setDeleteTarget(null);
      fetchPatients();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Patient Registry
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Search by Patient ID, Full Name, or Mobile Number
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingPatient(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-sm font-semibold shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          Register Patient
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Name, Phone Number, or Patient ID (e.g. PT-1001)..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {[
            { key: "all", label: "All Patients" },
            { key: "returning", label: "Returning" },
            { key: "new", label: "First-Time / New" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === tab.key
                  ? "bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Searching patient records..." />
        ) : patients.length === 0 ? (
          <div className="py-16 text-center px-4">
            <p className="text-base font-bold text-slate-800 dark:text-slate-100">
              No patients found
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {search
                ? "Try searching with a different Patient ID, name, or phone number."
                : "Register your first patient to start recording consultations."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3.5">Patient ID</th>
                  <th className="px-5 py-3.5">Patient Details</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Registration</th>
                  <th className="px-5 py-3.5">Latest Visit</th>
                  <th className="px-5 py-3.5 text-center">Visits</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {patients.map((p, idx) => (
                  <motion.tr
                    key={p.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: Math.min(idx * 0.02, 0.2) }}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <Link
                        to={`/patients/${p.id}`}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold text-xs"
                      >
                        {p.patient_id}
                      </Link>
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        to={`/patients/${p.id}`}
                        className="font-bold text-slate-900 dark:text-white hover:text-teal-600"
                      >
                        {p.full_name}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {p.age !== null && p.age !== undefined ? `${p.age} yrs` : "—"} ·{" "}
                        {p.gender}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300">
                      <p className="flex items-center gap-1.5 font-medium">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {p.mobile_number}
                      </p>
                      {p.email && (
                        <p className="text-slate-400 truncate max-w-[180px] mt-0.5">
                          {p.email}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {formatDisplayDate(p.registration_date)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      {p.latest_visit_date ? (
                        <span className="font-semibold text-sky-700 dark:text-sky-400">
                          {formatDisplayDate(p.latest_visit_date)}
                        </span>
                      ) : (
                        <span className="text-slate-400">No visits yet</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {p.visit_count || 0}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/patients/${p.id}`}
                          className="p-2 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/50"
                          title="Open Patient Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setVisitPatient(p)}
                          className="p-2 rounded-lg text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                          title="New Consultation"
                        >
                          <Stethoscope className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPatient(p);
                            setFormOpen(true);
                          }}
                          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit Patient"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          title="Delete Patient"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PatientFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        patient={editingPatient}
        onSaved={() => fetchPatients()}
      />

      <VisitFormModal
        isOpen={Boolean(visitPatient)}
        onClose={() => setVisitPatient(null)}
        patient={visitPatient}
        onSaved={() => fetchPatients()}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Patient Record"
        message={`Are you sure you want to permanently delete ${deleteTarget?.full_name} (${deleteTarget?.patient_id}) and all associated case-taking, consultation visits, prescriptions, and appointments?`}
        confirmLabel="Delete Permanently"
      />
    </AnimatedPage>
  );
}

