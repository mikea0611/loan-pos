
import Decimal from 'decimal.js'

interface CollectionPoint {
  expected: number
  actual: number
}

export interface CollectionMetrics {
  expectedTotal: number
  actualTotal: number
  remainingExpected: number
  collectionRate: number | null
}

export function calculateCollectionMetrics(
  points: CollectionPoint[],
): CollectionMetrics {
  const expected = points.reduce(
    (total, point) => total.plus(point.expected),
    new Decimal(0),
  )

  const actual = points.reduce(
    (total, point) => total.plus(point.actual),
    new Decimal(0),
  )

  return {
    expectedTotal: expected.toNumber(),

    actualTotal: actual.toNumber(),

    remainingExpected: Decimal.max(
      expected.minus(actual),
      0,
    ).toNumber(),

    collectionRate: expected.gt(0)
      ? actual.div(expected).mul(100).toNumber()
      : null,
  }
}
