
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bell, Menu } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from '@/components/ui/sheet'

import Sidebar from '@/layouts/Sidebar'
import { navigationItems } from '@/routes/navigation'

export default function Header() {
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const currentPage =
    navigationItems.find(
      (item) => item.path === location.pathname,
    )?.title ?? 'Loan POS'

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between gap-4 border-b bg-card px-4 sm:px-6">

      <div className="flex min-w-0 items-center gap-3">

        {/* Mobile Navigation */}
        <Sheet
          open={mobileMenuOpen}
          onOpenChange={setMobileMenuOpen}
        >
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>

          <SheetContent
            side="left"
            className="w-[280px] p-0"
          >
            <SheetTitle className="sr-only">
              Navigation Menu
            </SheetTitle>

            <SheetDescription className="sr-only">
              Navigate between Loan POS modules.
            </SheetDescription>

            <Sidebar
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </SheetContent>
        </Sheet>

        {/* Current Page */}
        <h2 className="truncate text-base font-semibold sm:text-lg">
          {currentPage}
        </h2>
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          title="Notifications will be available later"
          disabled
        >
          <Bell className="size-5 text-muted-foreground" />
        </Button>
      </div>

    </header>
  )
}
