import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Stethoscope, Plus, Calendar, Clock, ArrowRight } from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import VisitFormModal from "@/components/modals/VisitFormModal";
import { patientAPI, visitAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { formatDisplayDate } from "@/utils/formatters";

export default function VisitsPage() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 250);
  const [matchedPatients, setMatchedPatients] = useState([]);
  const [recentVisits, setRecentVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);

  const loadVisits = () => {
    setLoading(true);
    visitAPI
      .list()
      .then((res) => setRecentVisits(res.data.visits || []))
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load consultations.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadVisits();
  }, []);

  useEffect(() => {
    if (!debounced.trim()) {
      setMatchedPatients([]);
      return;
    }
    patientAPI
      .list({ q: debounced.trim() })
      .then((res) => setMatchedPatients(res.data.patients || []))
      .catch(() => setMatchedPatients([]));
  }, [debounced]);

  return (
    <AnimatedPage className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Consultation &amp; Returning Visit Desk
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Search a returning patient to review their previous visit date and log a new consultation
        </p>
      </div>

      {/* Returning Patient Quick Lookup */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find patient by Patient ID (PT-1001), Name, or Mobile Number..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
        </div>

        {matchedPatients.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matchedPatients.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-teal-200/70 dark:border-teal-800/60 bg-teal-50/40 dark:bg-teal-950/20 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <Link
                    to={`/patients/${p.id}`}
                    className="font-bold text-sm text-slate-900 dark:text-white hover:text-teal-600"
                  >
                    {p.full_name}{" "}
                    <span className="text-xs text-teal-700 dark:text-teal-400">
                      ({p.patient_id})
                    </span>
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Reg: {formatDisplayDate(p.registration_date)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Last Visit: {formatDisplayDate(p.latest_visit_date)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPatient(p)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Consultation
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Consultations Log */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Recent Clinic Consultations ({recentVisits.length})
        </h2>

        {loading ? (
          <LoadingSpinner label="Loading consultation log..." />
        ) : recentVisits.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No consultations recorded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {recentVisits.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-xs font-bold">
                      {v.patient_code}
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Visit #{v.visit_number} · {formatDisplayDate(v.visit_date, true)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                      {v.visit_type}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {v.chief_complaint}
                  </p>
                </div>

                <Link
                  to={`/patients/${v.patient_id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline shrink-0"
                >
                  Open Timeline <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      <VisitFormModal
        isOpen={Boolean(selectedPatient)}
        onClose={() => setSelectedPatient(null)}
        patient={selectedPatient}
        onSaved={() => {
          loadVisits();
          if (debounced.trim()) {
            patientAPI
              .list({ q: debounced.trim() })
              .then((res) => setMatchedPatients(res.data.patients || []));
          }
        }}
      />
    </AnimatedPage>
  );
}

