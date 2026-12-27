
import { CalendarDays } from 'lucide-react'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder'

export default function CollectionsPage() {
  return (
    <ModulePlaceholder
      title="Collections"
      description="Track upcoming, due, and overdue loan installments."
      icon={CalendarDays}
    />
  )
}
