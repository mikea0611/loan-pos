
import AppRoutes from '@/routes/AppRoutes'

import BorrowersProvider
  from '@/features/borrowers/context/BorrowersProvider'

export default function App() {
  return (
    <BorrowersProvider>
      <AppRoutes />
    </BorrowersProvider>
  )
}
