import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { invalidatePendingExports } from './live-export'

interface Props {
  children: ReactNode
  onLogout: () => void
}

/** A failed render must never expose a partly calculated financial workspace. */
export default class WorkspaceErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // Do not send private record contents or error stacks to telemetry.
    invalidatePendingExports()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto max-w-xl space-y-4 p-6">
        <h1 className="text-xl font-semibold">Workspace temporarily unavailable</h1>
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
          The database response could not be displayed safely. No demo data or calculated totals are substituted.
          Reload and sign in again. If a transaction was interrupted, review its original inputs before trying again.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => window.location.reload()}>Reload workspace</Button>
          <Button variant="outline" onClick={this.props.onLogout}>Sign out</Button>
        </div>
      </main>
    )
  }
}
