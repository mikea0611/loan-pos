
import { ChartColumn } from 'lucide-react'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder'

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      title="Reports"
      description="Review financial performance, loan activity, collections, and business profitability."
      icon={ChartColumn}
    />
  )
}
