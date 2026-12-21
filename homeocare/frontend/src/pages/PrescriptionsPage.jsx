import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Eye, Download, Edit3, Trash2, FileText } from "lucide-react";
import AnimatedPage from "@/components/ui/AnimatedPage";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PrescriptionModal from "@/components/modals/PrescriptionModal";
import PrescriptionPreviewModal from "@/components/modals/PrescriptionPreviewModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { prescriptionAPI, extractErrorMessage } from "@/services";
import { useToast } from "@/context/ToastContext";
import { formatDisplayDate } from "@/utils/formatters";

export default function PrescriptionsPage() {
  const toast = useToast();
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRx, setEditingRx] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadPrescriptions = () => {
    setLoading(true);
    prescriptionAPI
      .list()
      .then((res) => setPrescriptions(res.data.prescriptions || []))
      .catch((err) => toast.error(extractErrorMessage(err, "Unable to load prescriptions.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPrescriptions();
  }, []);

  const handleDownloadPdf = async (rx) => {
    try {
      const res = await prescriptionAPI.downloadPdf(rx.id);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `HomeoCare_Rx_${rx.patient_code || "patient"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to download prescription PDF."));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await prescriptionAPI.remove(deleteTarget.id);
    setDeleteTarget(null);
    loadPrescriptions();
  };

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Homeopathic Prescriptions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Create multi-remedy prescriptions and export printable clinic PDFs
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingRx(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Prescription
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading prescriptions..." />
        ) : prescriptions.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-base font-bold">No prescriptions created yet</p>
            <p className="text-sm text-slate-500">
              Click &ldquo;New Prescription&rdquo; to prescribe remedies for a patient.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/patients/${rx.patient_id}`}
                      className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-xs font-bold"
                    >
                      {rx.patient_code}
                    </Link>
                    <Link
                      to={`/patients/${rx.patient_id}`}
                      className="text-sm font-bold text-slate-900 dark:text-white hover:text-teal-600"
                    >
                      {rx.patient_name || "Patient"}
                    </Link>
                    <span className="text-xs text-slate-500">
                      · {formatDisplayDate(rx.prescription_date, true)}
                    </span>
                    {rx.follow_up_date && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                        Follow-up: {formatDisplayDate(rx.follow_up_date)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {rx.medicines?.map((m, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <strong>{m.medicine_name}</strong> {m.potency} ({m.frequency})
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewId(rx.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(rx)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRx(rx);
                      setModalOpen(true);
                    }}
                    className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rx)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <PrescriptionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        existingRx={editingRx}
        onSaved={() => loadPrescriptions()}
      />
      <PrescriptionPreviewModal
        isOpen={Boolean(previewId)}
        onClose={() => setPreviewId(null)}
        prescriptionId={previewId}
      />
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Prescription"
        message="Are you sure you want to delete this prescription record?"
      />
    </AnimatedPage>
  );
}

