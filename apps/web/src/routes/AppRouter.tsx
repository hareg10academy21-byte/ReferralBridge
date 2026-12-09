import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AppLayout } from '../layouts/AppLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { NewReferralPage } from '../pages/NewReferralPage';
import { ReferralDetailPage } from '../pages/ReferralDetailPage';
import { ReferralListPage } from '../pages/ReferralListPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/referrals" element={<ReferralListPage />} />
            <Route path="/referrals/new" element={<NewReferralPage />} />
            <Route path="/referrals/:id" element={<ReferralDetailPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
