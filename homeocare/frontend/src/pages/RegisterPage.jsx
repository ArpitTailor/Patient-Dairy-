import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { HeartPulse } from "lucide-react";
import { authAPI, extractErrorMessage } from "@/services";
import { useAuth } from "@/context/AuthContext";
import { INPUT_CLS, LABEL_CLS } from "@/utils/formatters";

export default function RegisterPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    qualification: "BHMS",
    registration_number: "",
    specialization: "Classical Homeopathy",
    clinic_name: "",
    clinic_address: "",
    phone: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.register(form);
      setSession(res.data.access_token, res.data.doctor);
      navigate("/");
    } catch (err) {
      setError(extractErrorMessage(err, "Registration failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10 bg-gradient-to-br from-slate-50 via-sky-50/40 to-teal-50/50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-elevated p-8"
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 flex items-center justify-center text-white shadow-md">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Register Your HomeoCare Clinic
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create your doctor account and start managing patient records securely
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Doctor Full Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Ananya Sharma"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="doctor@clinic.com"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Password (min 8 chars) *</label>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Create a strong password"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 9876543210"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Qualification</label>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                placeholder="BHMS, MD (Hom)"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Medical Registration No.</label>
              <input
                type="text"
                value={form.registration_number}
                onChange={(e) =>
                  setForm({ ...form, registration_number: e.target.value })
                }
                placeholder="CCH / State Board Reg. No."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Clinic Name</label>
              <input
                type="text"
                value={form.clinic_name}
                onChange={(e) => setForm({ ...form, clinic_name: e.target.value })}
                placeholder="Arogya Homeopathic Clinic"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Specialization</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) =>
                  setForm({ ...form, specialization: e.target.value })
                }
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Clinic Address</label>
            <input
              type="text"
              value={form.clinic_address}
              onChange={(e) => setForm({ ...form, clinic_address: e.target.value })}
              placeholder="Clinic street, city, state"
              className={INPUT_CLS}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white font-semibold text-sm shadow-md transition-all disabled:opacity-60"
          >
            {loading ? "Creating Clinic Account..." : "Create Account & Enter Dashboard"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Already registered?{" "}
          <Link
            to="/login"
            className="font-semibold text-teal-600 dark:text-teal-400 hover:underline"
          >
            Sign In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

