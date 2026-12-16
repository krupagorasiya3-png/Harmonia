import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppShell } from "./components/layout/AppShell";
import { AuthPage } from "./pages/AuthPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CycleTrackerPage } from "./pages/CycleTrackerPage";
import { AICompanionPage } from "./pages/AICompanionPage";
import { MoodJournalPage } from "./pages/MoodJournalPage";
import { NutritionPage } from "./pages/NutritionPage";
import { WellnessTrackerPage } from "./pages/WellnessTrackerPage";
import { HealthInsightsPage } from "./pages/HealthInsightsPage";
import { HealthRecordsPage } from "./pages/HealthRecordsPage";
import { PartnerConnectPage } from "./pages/PartnerConnectPage";
import { SettingsPage } from "./pages/SettingsPage";

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-[#5E5768]">
        Loading your Harmonia space...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  return <AppShell>{children}</AppShell>;
};

const OnboardingRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  return <OnboardingPage />;
};

const PublicAuthRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={user.onboarding_completed ? "/dashboard" : "/onboarding"} replace />;
  }
  return <AuthPage />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<PublicAuthRoute />} />
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/dashboard" element={<ProtectedShell><DashboardPage /></ProtectedShell>} />
          <Route path="/cycle" element={<ProtectedShell><CycleTrackerPage /></ProtectedShell>} />
          <Route path="/companion" element={<ProtectedShell><AICompanionPage /></ProtectedShell>} />
          <Route path="/mood" element={<ProtectedShell><MoodJournalPage /></ProtectedShell>} />
          <Route path="/nutrition" element={<ProtectedShell><NutritionPage /></ProtectedShell>} />
          <Route path="/wellness" element={<ProtectedShell><WellnessTrackerPage /></ProtectedShell>} />
          <Route path="/insights" element={<ProtectedShell><HealthInsightsPage /></ProtectedShell>} />
          <Route path="/records" element={<ProtectedShell><HealthRecordsPage /></ProtectedShell>} />
          <Route path="/partner" element={<ProtectedShell><PartnerConnectPage /></ProtectedShell>} />
          <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
