import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Bell,
  Calendar as CalendarIcon,
} from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import AppointmentModal from "@/components/modals/AppointmentModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { appointmentAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { formatDisplayDate } from "@/utils/formatters";

const TABS = [
  { key: "today", label: "Today's Appointments" },
  { key: "upcoming", label: "Upcoming" },
  { key: "reminders", label: "Follow-up Reminders" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

export default function AppointmentsPage() {
  const toast = useToast();
  const [appointments, setAppointments] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("upcoming");

  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppt, setEditingAppt] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const loadAppointments = () => {
    setLoading(true);
    appointmentAPI
      .list()
      .then((res) => {
        setAppointments(res.data.appointments || []);
        setReminders(res.data.follow_up_reminders || []);
      })
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load appointments.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const updateStatus = async (appt, status) => {
    await appointmentAPI.update(appt.id, { status });
    loadAppointments();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await appointmentAPI.remove(deleteTarget.id);
    setDeleteTarget(null);
    loadAppointments();
  };

  // Calendar grid days
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayIdx; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(
        2,
        "0"
      )}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calMonth]);

  const apptsByDate = useMemo(() => {
    const map = {};
    for (const a of appointments) {
      if (!map[a.appointment_date]) map[a.appointment_date] = [];
      map[a.appointment_date].push(a);
    }
    return map;
  }, [appointments]);

  const filteredList = useMemo(() => {
    if (selectedDay) {
      return appointments.filter((a) => a.appointment_date === selectedDay);
    }
    if (tab === "today") {
      return appointments.filter((a) => a.appointment_date === todayIso);
    }
    if (tab === "upcoming") {
      return appointments.filter(
        (a) => a.status === "scheduled" && a.appointment_date >= todayIso
      );
    }
    if (tab === "completed") {
      return appointments.filter((a) => a.status === "completed");
    }
    if (tab === "cancelled") {
      return appointments.filter((a) => a.status === "cancelled");
    }
    return appointments;
  }, [appointments, tab, todayIso, selectedDay]);

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Appointments &amp; Follow-up Calendar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Schedule consultations, track follow-up reminders, and manage daily clinic flow
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingAppt(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Schedule Appointment
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Monthly Calendar */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-teal-600" />
              {calMonth.toLocaleDateString("en-IN", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setCalMonth(
                    new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1)
                  )
                }
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalMonth(
                    new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1)
                  )
                }
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 mb-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-10" />;
              const dayAppts = apptsByDate[cell.iso] || [];
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDay;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() =>
                    setSelectedDay((prev) => (prev === cell.iso ? "" : cell.iso))
                  }
                  className={`h-11 rounded-xl flex flex-col items-center justify-center text-xs font-semibold relative transition-all ${
                    isSelected
                      ? "bg-teal-600 text-white shadow-sm"
                      : isToday
                      ? "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 ring-1 ring-sky-400"
                      : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <span>{cell.day}</span>
                  {dayAppts.length > 0 && (
                    <span className="flex gap-0.5 mt-0.5">
                      {dayAppts.slice(0, 3).map((a, i) => (
                        <span
                          key={i}
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected
                              ? "bg-white"
                              : a.status === "completed"
                              ? "bg-emerald-500"
                              : a.status === "cancelled"
                              ? "bg-rose-400"
                              : "bg-teal-500"
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedDay && (
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span>
                Filtering date: <strong>{formatDisplayDate(selectedDay, true)}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedDay("")}
                className="text-teal-600 font-semibold hover:underline"
              >
                Clear date
              </button>
            </div>
          )}
        </div>

        {/* Right Side: Tabs & Queue */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setSelectedDay("");
                  setTab(t.key);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  !selectedDay && tab === t.key
                    ? "bg-gradient-to-r from-teal-600 to-sky-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card">
            {loading ? (
              <LoadingSpinner label="Loading appointments..." />
            ) : !selectedDay && tab === "reminders" ? (
              <div className="space-y-3">
                <h3 className="text-sm font-bold flex items-center gap-2 text-amber-700 dark:text-amber-400">
                  <Bell className="w-4 h-4" />
                  Prescription &amp; Scheduled Follow-up Reminders
                </h3>
                {reminders.length === 0 &&
                appointments.filter((a) => a.follow_up_reminder && a.status === "scheduled")
                  .length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No upcoming follow-up reminders.
                  </p>
                ) : (
                  <>
                    {appointments
                      .filter((a) => a.follow_up_reminder && a.status === "scheduled")
                      .map((a) => (
                        <div
                          key={a.id}
                          className="p-3.5 rounded-xl border border-amber-200/70 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between text-xs"
                        >
                          <div>
                            <Link
                              to={`/patients/${a.patient_id}`}
                              className="font-bold text-sm hover:text-teal-600"
                            >
                              {a.patient_name} ({a.patient_code})
                            </Link>
                            <p className="text-slate-500 mt-0.5">
                              Appointment Reminder: {formatDisplayDate(a.appointment_date, true)}{" "}
                              at {a.appointment_time}
                            </p>
                          </div>
                          <span className="font-semibold text-amber-700 dark:text-amber-300">
                            {a.patient_phone}
                          </span>
                        </div>
                      ))}
                    {reminders.map((r) => (
                      <div
                        key={r.id}
                        className="p-3.5 rounded-xl border border-sky-200/70 dark:border-sky-800/50 bg-sky-50/40 dark:bg-sky-950/20 flex items-center justify-between text-xs"
                      >
                        <div>
                          <Link
                            to={`/patients/${r.patient_id}`}
                            className="font-bold text-sm hover:text-teal-600"
                          >
                            {r.patient_name} ({r.patient_code})
                          </Link>
                          <p className="text-slate-500 mt-0.5">
                            Rx Follow-up Due: {formatDisplayDate(r.follow_up_date, true)}
                          </p>
                        </div>
                        <span className="font-semibold text-sky-700 dark:text-sky-300">
                          {r.patient_phone}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            ) : filteredList.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No appointments found in this view.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredList.map((appt) => (
                  <div
                    key={appt.id}
                    className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/patients/${appt.patient_id}`}
                          className="font-bold text-sm text-slate-900 dark:text-white hover:text-teal-600"
                        >
                          {appt.patient_name}
                        </Link>
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-[11px] font-bold">
                          {appt.patient_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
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
                      <p className="text-xs text-slate-500 mt-1">
                        {formatDisplayDate(appt.appointment_date, true)} ·{" "}
                        {appt.appointment_time} · {appt.appointment_type}
                        {appt.reason ? ` · ${appt.reason}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {appt.status === "scheduled" && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateStatus(appt, "completed")}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                            title="Mark Completed"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStatus(appt, "cancelled")}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                            title="Cancel Appointment"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAppt(appt);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit / Reschedule"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(appt)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <AppointmentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        existingAppt={editingAppt}
        defaultDate={selectedDay}
        onSaved={() => loadAppointments()}
      />
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Appointment"
        message={`Delete appointment for ${deleteTarget?.patient_name}?`}
      />
    </AnimatedPage>
  );
}

