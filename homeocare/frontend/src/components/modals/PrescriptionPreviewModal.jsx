import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import AnimatedModal from "@/components/ui/AnimatedModal";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { prescriptionAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { formatDisplayDate } from "@/utils/formatters";

export default function PrescriptionPreviewModal({
  isOpen,
  onClose,
  prescriptionId,
}) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!isOpen || !prescriptionId) return;
    setLoading(true);
    prescriptionAPI
      .get(prescriptionId)
      .then((res) => setData(res.data.prescription))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [isOpen, prescriptionId]);

  const handleDownloadPdf = async () => {
    if (!prescriptionId) return;
    setDownloading(true);
    try {
      const res = await prescriptionAPI.downloadPdf(prescriptionId);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `HomeoCare_Rx_${data?.patient?.patient_id || "patient"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to download prescription PDF."));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onClose}
      title="Prescription Preview & PDF"
      subtitle="Printable clinical prescription sheet"
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <LoadingSpinner label="Preparing prescription sheet..." />
      ) : !data ? (
        <p className="text-sm text-rose-600">Unable to load prescription details.</p>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-end gap-2.5 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-4 h-4" />
              Print Sheet
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 text-white text-xs font-semibold shadow-sm hover:from-teal-700 hover:to-sky-700 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {downloading ? "Generating PDF..." : "Download Official PDF"}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-6 sm:p-8 space-y-6 text-slate-900 dark:text-slate-100">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-teal-500 pb-4">
              <div>
                <h3 className="text-xl font-extrabold text-sky-700 dark:text-sky-400">
                  {data.doctor?.clinic_name || "HomeoCare Clinic"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {data.doctor?.clinic_address || "Clinic Address"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ph: {data.doctor?.clinic_phone || data.doctor?.phone || "—"} |{" "}
                  {data.doctor?.clinic_timings || ""}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-bold">
                  Dr. {data.doctor?.full_name || "Doctor"}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {data.doctor?.qualification} ({data.doctor?.specialization})
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reg. No: {data.doctor?.registration_number || "N/A"}
                </p>
              </div>
            </div>

            {/* Patient Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/60 p-4 text-xs">
              <div>
                <span className="text-slate-500">Patient ID:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {data.patient?.patient_id}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Name:</span>{" "}
                <strong className="text-slate-900 dark:text-white">
                  {data.patient?.full_name}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Age / Gender:</span>{" "}
                <strong>
                  {data.patient?.age ?? "—"} yrs / {data.patient?.gender}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Mobile:</span>{" "}
                <strong>{data.patient?.mobile_number}</strong>
              </div>
              <div>
                <span className="text-slate-500">Consultation Date:</span>{" "}
                <strong>
                  {formatDisplayDate(
                    data.visit?.visit_date || data.prescription_date,
                    true
                  )}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Follow-up Date:</span>{" "}
                <strong className="text-teal-700 dark:text-teal-300">
                  {formatDisplayDate(data.follow_up_date, true)}
                </strong>
              </div>
            </div>

            {(data.complaints_summary || data.visit?.chief_complaint) && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1">
                  Clinical Complaints
                </h4>
                <p className="text-sm">
                  {data.complaints_summary || data.visit?.chief_complaint}
                </p>
              </div>
            )}

            {/* Medicines Table */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-2">
                Rx — Prescribed Medicines
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-xs">
                  <thead className="bg-sky-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">Medicine</th>
                      <th className="px-3 py-2.5">Potency</th>
                      <th className="px-3 py-2.5">Dosage</th>
                      <th className="px-3 py-2.5">Frequency</th>
                      <th className="px-3 py-2.5">Duration</th>
                      <th className="px-3 py-2.5">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.medicines?.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2.5 font-semibold">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-bold">{m.medicine_name}</p>
                          <p className="text-[11px] text-slate-500">{m.medicine_type}</p>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-teal-700 dark:text-teal-300">
                          {m.potency || "—"}
                        </td>
                        <td className="px-3 py-2.5">{m.dosage || "—"}</td>
                        <td className="px-3 py-2.5">{m.frequency || "—"}</td>
                        <td className="px-3 py-2.5">{m.duration || "—"}</td>
                        <td className="px-3 py-2.5">
                          {m.administration_instructions || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {data.doctor_notes && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1">
                  Doctor Notes &amp; Advice
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {data.doctor_notes}
                </p>
              </div>
            )}

            {/* Signature Area */}
            <div className="pt-8 flex items-end justify-between border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] text-slate-400">
                Confidential medical record — HomeoCare Clinical Suite
              </p>
              <div className="text-right">
                <div className="w-44 border-b border-slate-400 mb-1.5 ml-auto" />
                <p className="text-xs font-bold">
                  Dr. {data.doctor?.full_name}
                </p>
                <p className="text-[11px] text-slate-500">
                  {data.doctor?.qualification} | Reg: {data.doctor?.registration_number || "N/A"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </AnimatedModal>
  );
}

