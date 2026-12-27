
import { Users } from 'lucide-react'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder'

export default function BorrowersPage() {
  return (
    <ModulePlaceholder
      title="Borrowers"
      description="Manage borrower profiles, documents, and loan histories."
      icon={Users}
    />
  )
}
