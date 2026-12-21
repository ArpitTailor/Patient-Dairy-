import { useEffect, useState } from "react";
import { ShieldCheck, Lock, Save, FileCheck2 } from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import { authAPI, dashboardAPI, extractErrorMessage } from "@/services";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatDateTime, INPUT_CLS, LABEL_CLS } from "@/utils/formatters";

export default function SettingsPage() {
  const { doctor, updateDoctorState, setSession } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    full_name: "",
    qualification: "",
    registration_number: "",
    specialization: "",
    clinic_name: "",
    clinic_address: "",
    phone: "",
    clinic_phone: "",
    consultation_fee: "",
    clinic_timings: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });

  const [passForm, setPassForm] = useState({
    current_password: "",
    new_password: "",
  });
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState({ type: "", text: "" });

  const [auditLogs, setAuditLogs] = useState([]);

  useEffect(() => {
    if (doctor) {
      setProfileForm({
        full_name: doctor.full_name || "",
        qualification: doctor.qualification || "",
        registration_number: doctor.registration_number || "",
        specialization: doctor.specialization || "",
        clinic_name: doctor.clinic_name || "",
        clinic_address: doctor.clinic_address || "",
        phone: doctor.phone || "",
        clinic_phone: doctor.clinic_phone || "",
        consultation_fee: doctor.consultation_fee || "",
        clinic_timings: doctor.clinic_timings || "",
      });
    }
  }, [doctor]);

  useEffect(() => {
    dashboardAPI
      .getAuditLogs(40)
      .then((res) => setAuditLogs(res.data.audit_logs || []))
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load audit logs.")));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: "", text: "" });
    try {
      const res = await authAPI.updateProfile(profileForm);
      updateDoctorState(res.data.doctor);
      setProfileMsg({ type: "success", text: "Doctor & clinic profile updated." });
    } catch (err) {
      setProfileMsg({
        type: "error",
        text: extractErrorMessage(err, "Unable to update profile."),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setSavingPass(true);
    setPassMsg({ type: "", text: "" });
    try {
      const res = await authAPI.changePassword(passForm);
      if (res.data?.access_token && doctor) {
        setSession(res.data.access_token, doctor);
      }
      setPassForm({ current_password: "", new_password: "" });
      setPassMsg({
        type: "success",
        text: "Password changed securely. Other active sessions have been revoked.",
      });
    } catch (err) {
      setPassMsg({
        type: "error",
        text: extractErrorMessage(err, "Unable to change password."),
      });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <AnimatedPage className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Clinic Profile &amp; Security Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Doctor details appear on printed Prescription PDFs. All clinical actions are audit-logged.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={saveProfile}
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-teal-600" />
            Doctor &amp; Clinic Details
          </h2>

          {profileMsg.text && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                profileMsg.type === "success"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Doctor Full Name *</label>
              <input
                type="text"
                required
                value={profileForm.full_name}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, full_name: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Qualification</label>
              <input
                type="text"
                value={profileForm.qualification}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, qualification: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Registration Number</label>
              <input
                type="text"
                value={profileForm.registration_number}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    registration_number: e.target.value,
                  })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Specialization</label>
              <input
                type="text"
                value={profileForm.specialization}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    specialization: e.target.value,
                  })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Clinic Name</label>
              <input
                type="text"
                value={profileForm.clinic_name}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, clinic_name: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Clinic Phone</label>
              <input
                type="tel"
                value={profileForm.clinic_phone}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, clinic_phone: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Clinic Timings</label>
              <input
                type="text"
                value={profileForm.clinic_timings}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    clinic_timings: e.target.value,
                  })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Consultation Fee</label>
              <input
                type="text"
                value={profileForm.consultation_fee}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    consultation_fee: e.target.value,
                  })
                }
                placeholder="e.g. INR 500"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Clinic Address</label>
            <textarea
              rows={2}
              value={profileForm.clinic_address}
              onChange={(e) =>
                setProfileForm({ ...profileForm, clinic_address: e.target.value })
              }
              className={INPUT_CLS}
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? "Saving..." : "Save Clinic Profile"}
          </button>
        </form>

        {/* Password & Compliance */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={changePassword}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-4"
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-sky-600" />
              Change Password
            </h2>

            {passMsg.text && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                  passMsg.type === "success"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {passMsg.text}
              </div>
            )}

            <div>
              <label className={LABEL_CLS}>Current Password</label>
              <input
                type="password"
                required
                value={passForm.current_password}
                onChange={(e) =>
                  setPassForm({ ...passForm, current_password: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>New Password (min 8 characters)</label>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={passForm.new_password}
                onChange={(e) =>
                  setPassForm({ ...passForm, new_password: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
            <button
              type="submit"
              disabled={savingPass}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
            >
              {savingPass ? "Updating..." : "Update Password"}
            </button>
          </form>

          <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/60 p-5 space-y-2 text-xs">
            <h3 className="font-bold text-teal-800 dark:text-teal-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Healthcare Data Protection (India)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Patient clinical records are strictly scoped to the authenticated doctor&apos;s ObjectId, protected via JWT authentication with session revocation, hashed credentials, and immutable audit trails aligned with India&apos;s Digital Personal Data Protection (DPDP) Act principles.
            </p>
          </div>
        </div>
      </div>

      {/* Audit Log Viewer */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card">
        <h2 className="text-base font-bold mb-4">Security &amp; Clinical Audit Logs</h2>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{log.action}</td>
                  <td className="px-4 py-2.5">{log.entity_type}</td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {JSON.stringify(log.details || {})}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AnimatedPage>
  );
}

