
import { useState } from 'react'
import { ChartColumn, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { Separator } from '@/components/ui/separator'

import { formatCurrency } from '@/utils/formatters'

import {
  calculateCollectionMetrics,
} from '@/utils/collection-metrics'

import type {
  CollectionChartPoint,
  DashboardPeriod,
} from '../types/dashboard.types'

interface DashboardCollectionsChartProps {
  data: Record<
    DashboardPeriod,
    CollectionChartPoint[]
  >
}

const periods: DashboardPeriod[] = [
  'This Week',
  'This Month',
  'This Year',
  'All Time',
]

export default function DashboardCollectionsChart({
  data,
}: DashboardCollectionsChartProps) {
  const [period, setPeriod] =
    useState<DashboardPeriod>('This Month')

  const chartData = data[period]

  const {
    expectedTotal,
    actualTotal,
    remainingExpected,
  } = calculateCollectionMetrics(chartData)

  const hasData = chartData.some(
    (point) =>
      point.expected !== 0 ||
      point.actual !== 0,
  )

  return (
    <section
      aria-labelledby="collections-chart-heading"
      className="min-w-0"
    >
      <Card className="h-full shadow-sm">

        {/* Chart Header */}
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                <ChartColumn
                  className="size-5"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-1.5">
                <CardTitle
                  id="collections-chart-heading"
                  className="text-lg font-semibold"
                >
                  Expected vs. Actual Collections
                </CardTitle>

                <CardDescription>
                  Compare scheduled payments with
                  credited collections.
                </CardDescription>
              </div>
            </div>

            {/* Period Filter */}
            <Select
              value={period}
              onValueChange={(value) =>
                setPeriod(value as DashboardPeriod)
              }
            >
              <SelectTrigger
                aria-label="Collection chart period"
                className="w-full sm:w-[150px]"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {periods.map((item) => (
                  <SelectItem
                    key={item}
                    value={item}
                  >
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">

          {/* Collection Totals */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Expected Collections
              </p>

              <p className="break-words text-xl font-semibold tabular-nums">
                {formatCurrency(expectedTotal)}
              </p>
            </div>

            <div className="space-y-2 rounded-lg border border-green-200 bg-green-50 p-4">
              <p className="text-xs font-medium text-green-700">
                Actual Credited Collections
              </p>

              <p className="break-words text-xl font-semibold text-green-700 tabular-nums">
                {formatCurrency(actualTotal)}
              </p>
            </div>

          </div>

          {/* Collections Chart */}
          {hasData ? (
            <div
              role="img"
              aria-label={`Collection comparison for ${period}. Expected ${formatCurrency(expectedTotal)}, actual ${formatCurrency(actualTotal)}.`}
              className="h-[280px] w-full min-w-0 sm:h-[320px]"
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={chartData}
                  margin={{
                    top: 10,
                    right: 8,
                    left: 0,
                    bottom: 5,
                  }}
                  barGap={4}
                  barCategoryGap="25%"
                >
                  <CartesianGrid
                    stroke="#E2E8E4"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: '#64748B',
                    }}
                    tickMargin={10}
                    minTickGap={12}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={60}
                    tick={{
                      fontSize: 11,
                      fill: '#64748B',
                    }}
                    tickFormatter={(value) =>
                      `₱${Number(value).toLocaleString('en-PH')}`
                    }
                  />

                  <Tooltip
                    cursor={{
                      fill: '#F1F5F3',
                    }}
                    formatter={(value) =>
                      formatCurrency(Number(value ?? 0))
                    }
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8E4',
                      backgroundColor: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />

                  <Legend
                    iconType="square"
                    iconSize={10}
                    wrapperStyle={{
                      fontSize: '12px',
                      paddingTop: '12px',
                    }}
                  />

                  <Bar
                    dataKey="expected"
                    name="Expected"
                    fill="#BBF7D0"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />

                  <Bar
                    dataKey="actual"
                    name="Actual"
                    fill="#15803D"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center">
              <div className="flex size-12 items-center justify-center rounded-lg bg-muted">
                <ChartColumn
                  className="size-6 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <p className="text-sm font-medium">
                No collection data
              </p>

              <p className="text-xs text-muted-foreground">
                There are no scheduled or credited
                collections for this period.
              </p>
            </div>
          )}

          {/* Remaining Expected Amount */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3">
            <span className="text-sm text-muted-foreground">
              Scheduled amount not yet credited
            </span>

            <span className="text-sm font-semibold tabular-nums">
              {formatCurrency(remainingExpected)}
            </span>
          </div>

          {/* Explanation */}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Actual collections include amounts credited
            toward scheduled installments. Newly received
            advances and penalties are excluded.
            Expected collections may include future
            scheduled installments.
          </p>

          <Separator />

          {/* View Collections */}
          <Link
            to="/collections"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            View Collections

            <ArrowUpRight
              className="size-4"
              aria-hidden="true"
            />
          </Link>

        </CardContent>
      </Card>
    </section>
  )
}
