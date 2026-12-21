import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserPlus,
  Repeat,
  Stethoscope,
  CalendarClock,
  Activity,
  ArrowRight,
  Clock,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import AnimatedPage from "@/components/ui/AnimatedPage";
import StatCard from "@/components/ui/StatCard";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PatientFormModal from "@/components/modals/PatientFormModal";
import { dashboardAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { formatDateTime } from "@/utils/formatters";
import { useAuth } from "@/context/AuthContext";

export default function DashboardPage() {
  const { doctor } = useAuth();
  const toast = useToast();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddPatient, setShowAddPatient] = useState(false);

  const loadMetrics = () => {
    setLoading(true);
    dashboardAPI
      .getMetrics()
      .then((res) => setMetrics(res.data))
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load dashboard metrics.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  if (loading && !metrics) {
    return <LoadingSpinner label="Loading clinic dashboard analytics..." />;
  }

  const summary = metrics?.summary || {
    total_patients: 0,
    new_patients: 0,
    returning_patients: 0,
    todays_consultations: 0,
    upcoming_appointments: 0,
  };
  const monthlyStats = metrics?.monthly_statistics || [];
  const todaysAppts = metrics?.todays_appointments || [];
  const activities = metrics?.recent_activities || [];

  return (
    <AnimatedPage className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Welcome back, Dr. {doctor?.full_name || "Doctor"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time overview of your homeopathic clinic activity and patient care
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddPatient(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-sm font-semibold shadow-sm transition-all"
          >
            <UserPlus className="w-4 h-4" />
            New Patient
          </button>
          <Link
            to="/visits"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Stethoscope className="w-4 h-4 text-teal-600" />
            Consultation Desk
          </Link>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Patients"
          value={summary.total_patients}
          subtitle="Active clinic registry"
          icon={Users}
          accent="blue"
          delay={0}
        />
        <StatCard
          title="New Patients"
          value={summary.new_patients}
          subtitle="Registered this month"
          icon={UserPlus}
          accent="teal"
          delay={0.05}
        />
        <StatCard
          title="Returning Patients"
          value={summary.returning_patients}
          subtitle="2+ recorded visits"
          icon={Repeat}
          accent="indigo"
          delay={0.1}
        />
        <StatCard
          title="Today's Consults"
          value={summary.todays_consultations}
          subtitle="Visits logged today"
          icon={Stethoscope}
          accent="emerald"
          delay={0.15}
        />
        <StatCard
          title="Upcoming Appts"
          value={summary.upcoming_appointments}
          subtitle="Scheduled queue"
          icon={CalendarClock}
          accent="amber"
          delay={0.2}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Monthly Consultation Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total consultations vs new patient registrations (6 months)
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyStats}>
                <defs>
                  <linearGradient id="consultFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="newFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="short_month" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area
                  type="monotone"
                  dataKey="consultations"
                  name="Consultations"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  fill="url(#consultFill)"
                />
                <Area
                  type="monotone"
                  dataKey="new_patients"
                  name="New Patients"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fill="url(#newFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Returning vs New Patient Visits
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monthly breakdown of follow-up continuity
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="short_month" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="new_patients"
                  name="New Registrations"
                  fill="#0ea5e9"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="returning_visits"
                  name="Returning Visits"
                  fill="#14b8a6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Today's Appointments & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Appointments */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Today&apos;s Appointments
            </h2>
            <Link
              to="/appointments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
            >
              View Calendar <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {todaysAppts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No appointments scheduled for today.
            </div>
          ) : (
            <div className="space-y-3">
              {todaysAppts.map((appt) => (
                <div
                  key={appt.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                >
                  <div>
                    <Link
                      to={`/patients/${appt.patient_id}`}
                      className="text-sm font-bold text-slate-900 dark:text-white hover:text-teal-600"
                    >
                      {appt.patient_name}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({appt.patient_code})
                      </span>
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {appt.appointment_time} · {appt.appointment_type}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                      appt.status === "completed"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : appt.status === "cancelled"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        : "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                    }`}
                  >
                    {appt.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activities */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Clinic Activities
            </h2>
            <Link
              to="/settings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
            >
              Audit Logs <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {activities.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No recent activities recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {activities.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 text-xs"
                >
                  <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 shrink-0">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      {log.action.replace(/_/g, " ")}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {log.details?.patient_id
                        ? `Patient ${log.details.patient_id}`
                        : log.entity_type}{" "}
                      · {formatDateTime(log.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <PatientFormModal
        isOpen={showAddPatient}
        onClose={() => setShowAddPatient(false)}
        onSaved={() => loadMetrics()}
      />
    </AnimatedPage>
  );
}

