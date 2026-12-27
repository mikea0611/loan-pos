
import { Wallet } from 'lucide-react'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder'

export default function PaymentsPage() {
  return (
    <ModulePlaceholder
      title="Payments"
      description="Record payments, advances, penalties, and payment adjustments."
      icon={Wallet}
    />
  )
}
