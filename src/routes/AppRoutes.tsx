
import { Routes, Route, Navigate } from 'react-router-dom'

import AppLayout from '@/layouts/AppLayout'

import DashboardPage from '@/features/dashboard/DashboardPage'
import BorrowersPage from '@/features/borrowers/BorrowersPage'
import LoansPage from '@/features/loans/LoansPage'
import PaymentsPage from '@/features/payments/PaymentsPage'
import CollectionsPage from '@/features/collections/CollectionsPage'
import CapitalCashFlowPage from '@/features/capital-cash-flow/CapitalCashFlowPage'
import ReportsPage from '@/features/reports/ReportsPage'
import SettingsPage from '@/features/settings/SettingsPage'
import BorrowerProfilePage from '@/features/borrowers/BorrowerProfilePage'

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />

        <Route
          path="borrowers"
          element={<BorrowersPage />}
        />

        <Route
        path="borrowers/:borrowerCode"
        element={<BorrowerProfilePage />}
        />

        <Route
          path="loans"
          element={<LoansPage />}
        />

        <Route
          path="payments"
          element={<PaymentsPage />}
        />

        <Route
          path="collections"
          element={<CollectionsPage />}
        />

        <Route
          path="capital-cash-flow"
          element={<CapitalCashFlowPage />}
        />

        <Route
          path="reports"
          element={<ReportsPage />}
        />

        <Route
          path="settings"
          element={<SettingsPage />}
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Route>
    </Routes>
  )
}
