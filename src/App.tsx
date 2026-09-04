import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import AdminLayout from "./layouts/AdminLayout";
import DashboardPage from "./pages/DashboardPage";
import IdentityVerificationPage from "./pages/IdentityVerificationPage";
import CommunityVerificationPage from "./pages/CommunityVerificationPage";
import BroadcastPage from "./pages/BroadcastPage";
import PaymentsPage from "./pages/PaymentsPage";
import RidesPage from "./pages/RidesPage";
import SupportPage from "./pages/SupportPage";
import ReferralsPage from "./pages/ReferralsPage";
import AppUpdatePage from "./pages/AppUpdatePage";
import RequireAuth from "./components/RequireAuth";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <AdminLayout />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/identity-verification" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="identity-verification" element={<IdentityVerificationPage />} />
            <Route path="community-verification" element={<CommunityVerificationPage />} />
            <Route path="broadcast" element={<BroadcastPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="rides" element={<RidesPage />} />
            <Route path="referrals" element={<ReferralsPage />} />
            <Route path="app-update" element={<AppUpdatePage />} />
            <Route path="support" element={<SupportPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/identity-verification" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
