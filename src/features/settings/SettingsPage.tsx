
import { Settings } from 'lucide-react'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder'

export default function SettingsPage() {
  return (
    <ModulePlaceholder
      title="Settings"
      description="Manage loan configurations, payment preferences, notifications, backups, and activity history."
      icon={Settings}
    />
  )
}
