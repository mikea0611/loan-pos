
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  borrowersMockData,
} from '@/features/borrowers/data/borrowers.mock'

import {
  sortBorrowers,
  paginateBorrowers,
} from '@/features/borrowers/utils/borrower-directory.utils'

import type {
  BorrowerDirectoryRecord,
} from '@/features/borrowers/types/borrower.types'

const records: BorrowerDirectoryRecord[] =
  Array.from({ length: 27 }, (_, index) => ({
    ...borrowersMockData[0],

    id: `pagination-test-${index + 1}`,

    borrowerCode:
      `BR-TEST-${String(index + 1).padStart(3, '0')}`,

    fullName:
      `Test Borrower ${index + 1}`,
  }))

describe('sortBorrowers', () => {
  it('sorts newest registered first', () => {
    const result = sortBorrowers(
      borrowersMockData,
      'newest',
    )

    expect(result[0].borrowerCode)
      .toBe('BR-0002')
  })

  it('sorts oldest registered first', () => {
    const result = sortBorrowers(
      borrowersMockData,
      'oldest',
    )

    expect(result[0].borrowerCode)
      .toBe('BR-0001')
  })

  it('sorts names alphabetically', () => {
    const result = sortBorrowers(
      borrowersMockData,
      'name-asc',
    )

    expect(result[0].fullName)
      .toBe('Juan Reyes Garcia')
  })

  it('sorts names in reverse alphabetical order', () => {
    const result = sortBorrowers(
      borrowersMockData,
      'name-desc',
    )

    expect(result[0].fullName)
      .toBe('Maria Santos Dela Cruz')
  })

  it('sorts highest outstanding balance first', () => {
    const result = sortBorrowers(
      borrowersMockData,
      'balance-desc',
    )

    expect(
      result[0].financialSummary
        .outstandingReceivables,
    ).toBe(13000)
  })

  it('does not mutate the supplied array', () => {
    const original = [...borrowersMockData]

    const result = sortBorrowers(
      original,
      'newest',
    )

    expect(original[0].borrowerCode)
      .toBe('BR-0001')

    expect(result).not.toBe(original)
  })

  it('uses borrower code to resolve sorting ties', () => {
    const result = sortBorrowers(
      [...records].reverse(),
      'newest',
    )

    expect(result[0].borrowerCode)
      .toBe('BR-TEST-001')
  })
})

describe('paginateBorrowers', () => {
  it('returns the first ten records', () => {
    const result = paginateBorrowers(
      records,
      1,
      10,
    )

    expect(result.items).toHaveLength(10)
    expect(result.totalItems).toBe(27)
    expect(result.totalPages).toBe(3)
    expect(result.startItem).toBe(1)
    expect(result.endItem).toBe(10)
  })

  it('returns the correct second page', () => {
    const result = paginateBorrowers(
      records,
      2,
      10,
    )

    expect(result.items).toHaveLength(10)
    expect(result.startItem).toBe(11)
    expect(result.endItem).toBe(20)
    expect(result.items[0].borrowerCode)
      .toBe('BR-TEST-011')
  })

  it('handles a partially filled final page', () => {
    const result = paginateBorrowers(
      records,
      3,
      10,
    )

    expect(result.items).toHaveLength(7)
    expect(result.startItem).toBe(21)
    expect(result.endItem).toBe(27)
  })

  it('supports a page size of 25', () => {
    const result = paginateBorrowers(
      records,
      1,
      25,
    )

    expect(result.items).toHaveLength(25)
    expect(result.totalPages).toBe(2)
  })

  it('supports a page size of 50', () => {
    const result = paginateBorrowers(
      records,
      1,
      50,
    )

    expect(result.items).toHaveLength(27)
    expect(result.totalPages).toBe(1)
  })

  it('prevents page numbers below one', () => {
    const result = paginateBorrowers(
      records,
      -5,
      10,
    )

    expect(result.currentPage).toBe(1)
  })

  it('prevents page numbers above the final page', () => {
    const result = paginateBorrowers(
      records,
      99,
      10,
    )

    expect(result.currentPage).toBe(3)
    expect(result.items).toHaveLength(7)
  })

  it('handles an empty directory', () => {
    const result = paginateBorrowers(
      [],
      1,
      10,
    )

    expect(result.items).toEqual([])
    expect(result.totalItems).toBe(0)
    expect(result.totalPages).toBe(1)
    expect(result.currentPage).toBe(1)
    expect(result.startItem).toBe(0)
    expect(result.endItem).toBe(0)
  })

  it('handles invalid numeric page values', () => {
    const result = paginateBorrowers(
      records,
      Number.NaN,
      10,
    )

    expect(result.currentPage).toBe(1)
  })
})
