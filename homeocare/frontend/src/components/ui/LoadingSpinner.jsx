import { motion } from "framer-motion";

export default function LoadingSpinner({ label = "Loading clinical records..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }}
        className="w-9 h-9 rounded-full border-[3px] border-teal-100 border-t-teal-600 dark:border-slate-800 dark:border-t-teal-400"
      />
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        {label}
      </p>
    </div>
  );
}

