import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import DashboardLayout from "@/layouts/DashboardLayout";
import { LoadingSpinner } from "@/components/ui";
import { ProtectedRoute, PublicOnlyRoute } from "./RouteGuards";

const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const PatientsPage = lazy(() => import("@/pages/PatientsPage"));
const PatientProfilePage = lazy(() => import("@/pages/PatientProfilePage"));
const VisitsPage = lazy(() => import("@/pages/VisitsPage"));
const PrescriptionsPage = lazy(() => import("@/pages/PrescriptionsPage"));
const MedicinesPage = lazy(() => import("@/pages/MedicinesPage"));
const AppointmentsPage = lazy(() => import("@/pages/AppointmentsPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));

function PageFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <LoadingSpinner label="Loading workspace..." />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="patients" element={<PatientsPage />} />
            <Route path="patients/:id" element={<PatientProfilePage />} />
            <Route path="visits" element={<VisitsPage />} />
            <Route path="prescriptions" element={<PrescriptionsPage />} />
            <Route path="medicines" element={<MedicinesPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AnimatePresence>
  );
}
