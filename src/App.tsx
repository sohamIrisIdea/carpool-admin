import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import ComingSoonMerchPage from "./pages/ComingSoonMerchPage";
import AdminLayout from "./layouts/AdminLayout";
import DashboardPage from "./pages/DashboardPage";
import UsersPage from "./pages/UsersPage";
import BroadcastPage from "./pages/BroadcastPage";
import CommunitiesPage from "./pages/CommunitiesPage";
import CommunityDetailsPage from "./pages/CommunityDetailsPage";
import CommunityFolderPage from "./pages/CommunityFolderPage";
import PaymentsPage from "./pages/PaymentsPage";
import RidesPage from "./pages/RidesPage";
import HelpAndChatPage from "./pages/HelpAndChatPage";
import ReferralsPage from "./pages/ReferralsPage";
import AppUpdatePage from "./pages/AppUpdatePage";
import SplashSettingsPage from "./pages/SplashSettingsPage";
import RequireAuth from "./components/RequireAuth";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/merchandise" element={<ComingSoonMerchPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <AdminLayout />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/users" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="communities" element={<CommunitiesPage />} />
            <Route path="community-verification" element={<Navigate to="/communities" replace />} />
            <Route path="add-community" element={<Navigate to="/communities" replace />} />
            <Route path="community-details" element={<CommunityDetailsPage />} />
            <Route path="community-folder" element={<CommunityFolderPage />} />
            <Route path="broadcast" element={<BroadcastPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="rides" element={<RidesPage />} />
            <Route path="referrals" element={<ReferralsPage />} />
            <Route path="app-update" element={<AppUpdatePage />} />
            <Route path="splash-screen" element={<SplashSettingsPage />} />
            <Route path="support" element={<HelpAndChatPage />} />
            <Route path="bot-chat" element={<Navigate to="/support" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/users" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
