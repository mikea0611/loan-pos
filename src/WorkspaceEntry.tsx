import { lazy, Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'

import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { queryClient } from '@/lib/query-client'

const DemoApp = lazy(() => import('./App'))
const LiveApp = lazy(() => import('./features/database/live/LiveApp'))

interface WorkspaceEntryProps {
  localDatabaseMode: boolean
}

export default function WorkspaceEntry({
  localDatabaseMode,
}: WorkspaceEntryProps) {
  if (localDatabaseMode) {
    return (
      <Suspense fallback={<p className="p-8">Loading local database workspace...</p>}>
        <LiveApp />
      </Suspense>
    )
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <TooltipProvider>
          <Suspense fallback={<p className="p-8">Loading demo workspace...</p>}>
            <DemoApp />
          </Suspense>

          <Toaster
            position="top-right"
            richColors
            closeButton
            theme="light"
          />
        </TooltipProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
