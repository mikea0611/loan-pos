
import AppRoutes from '@/routes/AppRoutes'

import BorrowersProvider
  from '@/features/borrowers/context/BorrowersProvider'

import PaymentsProvider
  from '@/features/payments/context/PaymentsProvider'

export default function App() {
  return (
    <BorrowersProvider>
      <PaymentsProvider>
        <AppRoutes />
      </PaymentsProvider>
    </BorrowersProvider>
  )
}
