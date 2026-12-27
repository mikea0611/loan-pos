
import { FileText } from 'lucide-react'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder'

export default function LoansPage() {
  return (
    <ModulePlaceholder
      title="Loans"
      description="Manage loan accounts, installment schedules, and outstanding balances."
      icon={FileText}
    />
  )
}
