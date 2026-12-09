import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { NewReferralPage } from '../pages/NewReferralPage';
import { ReferralDetailPage } from '../pages/ReferralDetailPage';
import { ReferralListPage } from '../pages/ReferralListPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/referrals" element={<ReferralListPage />} />
          <Route path="/referrals/new" element={<NewReferralPage />} />
          <Route path="/referrals/:id" element={<ReferralDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
