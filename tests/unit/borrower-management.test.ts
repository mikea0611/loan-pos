
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  borrowersMockData,
} from '@/features/borrowers/data/borrowers.mock'

import {
  borrowerFormDefaults,
  borrowerArchiveSchema,
} from '@/features/borrowers/schemas/borrower.schema'

import {
  createDemoBorrower,
} from '@/features/borrowers/utils/borrower-registration.utils'

import {
  updateDemoBorrower,
  archiveDemoBorrower,
  restoreDemoBorrower,
} from '@/features/borrowers/utils/borrower-management.utils'

import {
  calculateBorrowersSummary,
  filterBorrowers,
} from '@/features/borrowers/utils/borrower.utils'

function createTestBorrower() {
  return createDemoBorrower(
    {
      ...borrowerFormDefaults,
      fullName: 'Ana Mendoza Reyes',
    },
    borrowersMockData,
  )
}

describe('borrowerArchiveSchema', () => {
  it('accepts a valid reason', () => {
    expect(
      borrowerArchiveSchema.safeParse({
        reason: 'No longer borrowing',
      }).success,
    ).toBe(true)
  })

  it('rejects an empty reason', () => {
    expect(
      borrowerArchiveSchema.safeParse({
        reason: '',
      }).success,
    ).toBe(false)
  })

  it('rejects whitespace-only reasons', () => {
    expect(
      borrowerArchiveSchema.safeParse({
        reason: '   ',
      }).success,
    ).toBe(false)
  })

  it('rejects excessively long reasons', () => {
    expect(
      borrowerArchiveSchema.safeParse({
        reason: 'a'.repeat(501),
      }).success,
    ).toBe(false)
  })
})

describe('updateDemoBorrower', () => {
  it('updates personal information', () => {
    const borrower = createTestBorrower()

    const updated = updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: 'Ana Mendoza Reyes',
        contactNumber: '09123456789',
        address: 'Test Address',
      },
      [],
    )

    expect(updated.contactNumber)
      .toBe('09123456789')

    expect(updated.address)
      .toBe('Test Address')
  })

  it('preserves the borrower ID and reference', () => {
    const borrower = createTestBorrower()

    const updated = updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: 'Ana Reyes',
      },
      [],
    )

    expect(updated.id).toBe(borrower.id)

    expect(updated.borrowerCode)
      .toBe(borrower.borrowerCode)
  })

  it('preserves financial information', () => {
    const borrower = borrowersMockData[0]

    const updated = updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: borrower.fullName,
        remarks: 'Updated remarks',
      },
      [],
    )

    expect(updated.financialSummary)
      .toEqual(borrower.financialSummary)
  })

  it('preserves the registration date', () => {
    const borrower = createTestBorrower()

    const updated = updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: borrower.fullName,
      },
      [],
    )

    expect(updated.createdAt)
      .toBe(borrower.createdAt)
  })

  it('records an edit history event', () => {
    const borrower = createTestBorrower()

    const updated = updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: 'Ana Reyes',
      },
      [],
    )

    expect(
      updated.managementHistory?.[0].action,
    ).toBe('Edited')

    expect(
      updated.managementHistory?.[0]
        .previousValues.fullName,
    ).toBe(borrower.fullName)
  })

  it('rejects editing archived borrowers', () => {
    const borrower = archiveDemoBorrower(
      createTestBorrower(),
      'Test reason',
    )

    expect(() =>
      updateDemoBorrower(
        borrower,
        {
          ...borrowerFormDefaults,
          fullName: borrower.fullName,
        },
        [],
      ),
    ).toThrow()
  })

  it('does not mutate the original borrower', () => {
    const borrower = createTestBorrower()

    updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: 'Changed Name',
      },
      [],
    )

    expect(borrower.fullName)
      .toBe('Ana Mendoza Reyes')
  })

  it('updates temporary document attachments', () => {
    const borrower = createTestBorrower()

    const document = {
      id: 'test-document',
      identificationType: 'National ID' as const,
      file: new File(
        ['test'],
        'sample.png',
        { type: 'image/png' },
      ),
    }

    const updated = updateDemoBorrower(
      borrower,
      {
        ...borrowerFormDefaults,
        fullName: borrower.fullName,
      },
      [document],
    )

    expect(updated.demoDocuments)
      .toHaveLength(1)

    expect(updated.demoDocuments?.[0].id)
      .toBe('test-document')
  })
})

describe('archiveDemoBorrower', () => {
  it('archives an eligible borrower', () => {
    const borrower = archiveDemoBorrower(
      createTestBorrower(),
      'No longer borrowing',
    )

    expect(borrower.status).toBe('Archived')
    expect(borrower.archivedAt).not.toBeNull()
  })

  it('stores the archive reason', () => {
    const borrower = archiveDemoBorrower(
      createTestBorrower(),
      'No longer borrowing',
    )

    expect(borrower.archiveReason)
      .toBe('No longer borrowing')
  })

  it('blocks borrowers with active loans', () => {
    expect(() =>
      archiveDemoBorrower(
        borrowersMockData[0],
        'Test reason',
      ),
    ).toThrow()
  })

  it('blocks outstanding receivables', () => {
    const borrower = createTestBorrower()

    const record = {
      ...borrower,
      financialSummary: {
        ...borrower.financialSummary,
        outstandingReceivables: 100,
      },
    }

    expect(() =>
      archiveDemoBorrower(
        record,
        'Test reason',
      ),
    ).toThrow()
  })

  it('requires an archive reason', () => {
    expect(() =>
      archiveDemoBorrower(
        createTestBorrower(),
        '   ',
      ),
    ).toThrow()
  })

  it('blocks repeated archiving', () => {
    const borrower = archiveDemoBorrower(
      createTestBorrower(),
      'First archive',
    )

    expect(() =>
      archiveDemoBorrower(
        borrower,
        'Second archive',
      ),
    ).toThrow()
  })

  it('preserves borrower financial records', () => {
    const borrower = createTestBorrower()

    const archived = archiveDemoBorrower(
      borrower,
      'Test reason',
    )

    expect(archived.financialSummary)
      .toEqual(borrower.financialSummary)

    expect(archived.documents)
      .toEqual(borrower.documents)
  })
})

describe('restoreDemoBorrower', () => {
  it('restores an archived borrower', () => {
    const archived = archiveDemoBorrower(
      createTestBorrower(),
      'Test reason',
    )

    const restored =
      restoreDemoBorrower(archived)

    expect(restored.status).toBe('Active')
    expect(restored.archivedAt).toBeNull()
    expect(restored.archiveReason).toBeNull()
  })

  it('preserves the previous archive event', () => {
    const archived = archiveDemoBorrower(
      createTestBorrower(),
      'Original archive reason',
    )

    const restored =
      restoreDemoBorrower(archived)

    expect(restored.managementHistory)
      .toHaveLength(2)

    expect(
      restored.managementHistory?.[0].action,
    ).toBe('Restored')

    expect(
      restored.managementHistory?.[1].reason,
    ).toBe('Original archive reason')
  })

  it('blocks restoring a non-archived borrower', () => {
    expect(() =>
      restoreDemoBorrower(
        createTestBorrower(),
      ),
    ).toThrow()
  })

  it('preserves the borrower reference', () => {
    const borrower = createTestBorrower()

    const restored = restoreDemoBorrower(
      archiveDemoBorrower(
        borrower,
        'Test reason',
      ),
    )

    expect(restored.borrowerCode)
      .toBe(borrower.borrowerCode)

    expect(restored.id).toBe(borrower.id)
  })
})

describe('borrower directory integration', () => {
  it('moves archived borrowers out of All', () => {
    const archived = archiveDemoBorrower(
      createTestBorrower(),
      'Test reason',
    )

    expect(
      filterBorrowers([archived], 'all'),
    ).toHaveLength(0)

    expect(
      filterBorrowers([archived], 'archived'),
    ).toHaveLength(1)
  })

  it('updates directory summary counts', () => {
    const archived = archiveDemoBorrower(
      createTestBorrower(),
      'Test reason',
    )

    const summary = calculateBorrowersSummary([
      ...borrowersMockData,
      archived,
    ])

    expect(summary.totalBorrowers).toBe(2)
    expect(summary.archivedBorrowers).toBe(1)
  })

  it('returns restored borrowers to All', () => {
    const restored = restoreDemoBorrower(
      archiveDemoBorrower(
        createTestBorrower(),
        'Test reason',
      ),
    )

    expect(
      filterBorrowers([restored], 'all'),
    ).toHaveLength(1)

    expect(
      filterBorrowers([restored], 'archived'),
    ).toHaveLength(0)
  })
})
