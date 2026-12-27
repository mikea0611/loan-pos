
import { Outlet } from 'react-router-dom'

import Sidebar from '@/layouts/Sidebar'
import Header from '@/layouts/Header'

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-background">

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r lg:block">
        <Sidebar />
      </aside>

      {/* Main Application Area */}
      <div className="min-h-screen lg:pl-64">

        <Header />

        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

      </div>
    </div>
  )
}
