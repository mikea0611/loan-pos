
import type { LucideIcon } from 'lucide-react'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

interface ModulePlaceholderProps {
  title: string
  description: string
  icon: LucideIcon
}

export default function ModulePlaceholder({
  title,
  description,
  icon: Icon,
}: ModulePlaceholderProps) {
  return (
    <section className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          {description}
        </p>
      </div>

      <Card className="shadow-sm">
        <CardContent className="flex min-h-[320px] flex-col items-center justify-center gap-4 px-6 py-12 text-center">

          <div className="flex size-16 items-center justify-center rounded-xl bg-primary-light text-primary">
            <Icon className="size-8" />
          </div>

          <h2 className="text-lg font-semibold">
            {title} Module
          </h2>

          <p className="max-w-sm text-sm text-muted-foreground">
            This module will be developed in Phase 6.
          </p>

        </CardContent>
      </Card>

    </section>
  )
}
