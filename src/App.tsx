import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

import {
  Wallet,
  Landmark,
  TrendingUp,
  ChartNoAxesCombined,
  Plus,
  Download,
  Trash2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

const financialCards = [
  {
    title: 'Available Funds',
    amount: '₱2,100.00',
    description: 'Current available cash',
    icon: Wallet,
  },
  {
    title: 'Total Invested',
    amount: '₱20,000.00',
    description: 'Lifetime capital invested',
    icon: Landmark,
  },
  {
    title: 'Actual Net Profit',
    amount: '₱400.00',
    description: 'Recognized net earnings',
    icon: TrendingUp,
  },
  {
    title: 'Projected Net Profit',
    amount: '₱5,900.00',
    description: 'Estimated total earnings',
    icon: ChartNoAxesCombined,
  },
]

const paymentStatuses = [
  {
    label: 'Paid',
    className: 'bg-success-light text-primary-dark',
  },
  {
    label: 'Upcoming',
    className: 'bg-slate-100 text-slate-600',
  },
  {
    label: 'Due Today',
    className: 'bg-warning-light text-amber-800',
  },
  {
    label: 'Partial',
    className: 'bg-partial-light text-blue-700',
  },
  {
    label: 'Delayed',
    className: 'bg-destructive-light text-red-700',
  },
  {
    label: 'Overdue – Partial',
    className: 'bg-destructive-light text-red-700',
  },
]

function App() {
  useEffect(() => {
  async function checkSupabaseConnection() {
    try {
      const { error } = await supabase.auth.getUser()

      if (error && error.name !== 'AuthSessionMissingError') {
        console.error('Supabase authentication check failed:', error.message)
        return
      }

      console.info('Supabase client initialized successfully.')
    } catch (error) {
      console.error('Supabase initialization check failed:', error)
    }
  }

  void checkSupabaseConnection()
}, [])
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">

        {/* Application Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Wallet className="size-6" />
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-primary-dark">
                Loan POS
              </h1>

              <p className="text-sm text-muted-foreground">
                Design System Preview
              </p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="border-primary/20 bg-primary-light text-primary-dark"
          >
            Development
          </Badge>
        </header>

        <Separator />

        {/* Financial Overview */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Financial Overview
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Preview of our reusable financial summary cards.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {financialCards.map((item) => {
              const Icon = item.icon

              return (
                <Card key={item.title} className="shadow-sm">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardDescription>
                        {item.title}
                      </CardDescription>

                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                        <Icon className="size-5" />
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-2">
                    <p className="text-2xl font-bold tracking-tight tabular-nums">
                      {item.amount}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        {/* Component Preview */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Component Preview</CardTitle>

            <CardDescription>
              Reusable interface elements for Loan POS.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">

            {/* Buttons */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">
                Buttons and Actions
              </h3>

              <div className="flex flex-wrap gap-3">
                <Button>
                  <Plus className="size-4" />
                  Create Loan
                </Button>

                <Button variant="outline">
                  <Download className="size-4" />
                  Export Report
                </Button>

                <Button
                  variant="destructive"
                  className="bg-destructive text-white hover:bg-destructive/90"
                >
                  <Trash2 className="size-4" />
                  Void Payment
                </Button>

                <Button disabled>
                  Disabled Button
                </Button>
              </div>
            </section>

            <Separator />

            {/* Form Inputs */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold">
                Form Inputs
              </h3>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="borrower-name">
                    Borrower Name
                  </Label>

                  <Input
                    id="borrower-name"
                    placeholder="Enter full name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="loan-amount">
                    Loan Amount
                  </Label>

                  <Input
                    id="loan-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="₱ 0.00"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact-number">
                    Contact Number
                  </Label>

                  <Input
                    id="contact-number"
                    type="tel"
                    placeholder="09XX XXX XXXX"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="interest-rate">
                    Monthly Interest Rate (%)
                  </Label>

                  <Input
                    id="interest-rate"
                    type="number"
                    defaultValue={10}
                    readOnly
                  />
                </div>
              </div>
            </section>

            <Separator />

            {/* Payment Statuses */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">
                Payment Statuses
              </h3>

              <div className="flex flex-wrap gap-2">
                {paymentStatuses.map((status) => (
                  <Badge
                    key={status.label}
                    variant="secondary"
                    className={status.className}
                  >
                    {status.label}
                  </Badge>
                ))}
              </div>
            </section>

          </CardContent>
        </Card>

        {/* Footer */}
        <footer className="border-t pt-6 text-center text-xs text-muted-foreground">
          Loan POS · Design System Preview · Development Only
        </footer>

      </div>
    </main>
  )
}

export default App
