import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterOrgPage } from './pages/auth/RegisterOrgPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { ActivateAccountPage } from './pages/auth/ActivateAccountPage';
import { AdminLayout } from './components/layout/AdminLayout';
import { OverviewPage } from './pages/admin/OverviewPage';
import { ManagersPage } from './pages/admin/ManagersPage';
import { OrganizationPage } from './pages/admin/OrganizationPage';
import { AlertsPage } from './pages/admin/AlertsPage';
import { ManagerPortal } from './pages/manager/ManagerPortal';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<div className="m1-tw-scope"><LoginPage /></div>} />
          <Route path="/register-org" element={<div className="m1-tw-scope"><RegisterOrgPage /></div>} />
          <Route path="/forgot-password" element={<div className="m1-tw-scope"><ForgotPasswordPage /></div>} />
          <Route path="/reset-password" element={<div className="m1-tw-scope"><ResetPasswordPage /></div>} />
          <Route path="/activate-account" element={<div className="m1-tw-scope"><ActivateAccountPage /></div>} />

          {/* Company Admin Viewpoint (M1 Protected) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['COMPANY_ADMIN']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/overview" replace />} />
            <Route path="overview" element={<OverviewPage />} />
            <Route path="managers" element={<ManagersPage />} />
            <Route path="organization" element={<OrganizationPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="*" element={<Navigate to="/admin/overview" replace />} />
          </Route>

          {/* Operations Portal (Backend-customized per-user view for Managers, Supervisors, Workers) */}
          <Route
            path="/manager/*"
            element={
              <ProtectedRoute allowedRoles={['MANAGER', 'SUPERVISOR', 'WORKER']}>
                <ManagerPortal />
              </ProtectedRoute>
            }
          />

          {/* Fallbacks */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
