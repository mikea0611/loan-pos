
import { Info } from 'lucide-react'

export default function DemoDataNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
    >
      <Info
        className="mt-0.5 size-4 shrink-0 text-slate-500"
        aria-hidden="true"
      />

      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-700">
          Development Preview
        </p>

        <p className="text-xs leading-relaxed text-slate-500">
          This dashboard uses demonstration data.
          Financial records are not yet connected
          to the database.
        </p>
      </div>
    </div>
  )
}
