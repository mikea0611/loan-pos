
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  MAX_DOCUMENT_SIZE,
  MAX_BORROWER_DOCUMENTS,
  validateBorrowerDocument,
  isDuplicateDocument,
  createPendingDocument,
  formatDocumentSize,
  isPdfDocument,
} from '@/features/borrowers/utils/borrower-document.utils'

import {
  createDemoBorrower,
} from '@/features/borrowers/utils/borrower-registration.utils'

import {
  borrowersMockData,
} from '@/features/borrowers/data/borrowers.mock'

import {
  borrowerFormDefaults,
} from '@/features/borrowers/schemas/borrower.schema'

function makeFile(
  name: string,
  type: string,
  size = 100,
  lastModified = 1000,
): File {
  return new File(
    [new Uint8Array(size)],
    name,
    {
      type,
      lastModified,
    },
  )
}

describe('validateBorrowerDocument', () => {
  it.each([
    ['sample.jpg', 'image/jpeg'],
    ['sample.jpeg', 'image/jpeg'],
    ['sample.png', 'image/png'],
    ['sample.pdf', 'application/pdf'],
  ])('accepts %s', (name, type) => {
    expect(
      validateBorrowerDocument(
        makeFile(name, type),
      ),
    ).toBeNull()
  })

  it('accepts uppercase extensions', () => {
    expect(
      validateBorrowerDocument(
        makeFile(
          'SAMPLE.JPG',
          'image/jpeg',
        ),
      ),
    ).toBeNull()
  })

  it('rejects unsupported extensions', () => {
    expect(
      validateBorrowerDocument(
        makeFile(
          'sample.exe',
          'application/octet-stream',
        ),
      ),
    ).not.toBeNull()
  })

  it('rejects mismatched MIME types', () => {
    expect(
      validateBorrowerDocument(
        makeFile(
          'sample.jpg',
          'application/pdf',
        ),
      ),
    ).not.toBeNull()
  })

  it('rejects empty files', () => {
    expect(
      validateBorrowerDocument(
        makeFile(
          'sample.png',
          'image/png',
          0,
        ),
      ),
    ).not.toBeNull()
  })

  it('accepts exactly 5 MB', () => {
    expect(
      validateBorrowerDocument(
        makeFile(
          'sample.pdf',
          'application/pdf',
          MAX_DOCUMENT_SIZE,
        ),
      ),
    ).toBeNull()
  })

  it('rejects files larger than 5 MB', () => {
    expect(
      validateBorrowerDocument(
        makeFile(
          'sample.pdf',
          'application/pdf',
          MAX_DOCUMENT_SIZE + 1,
        ),
      ),
    ).not.toBeNull()
  })

  it('handles missing browser MIME information', () => {
    expect(
      validateBorrowerDocument(
        makeFile('sample.pdf', ''),
      ),
    ).toBeNull()
  })
})

describe('isDuplicateDocument', () => {
  const file = makeFile(
    'sample.png',
    'image/png',
  )

  const documents = [
    createPendingDocument(
      file,
      'National ID',
    ),
  ]

  it('detects the same attachment', () => {
    expect(
      isDuplicateDocument(
        documents,
        file,
      ),
    ).toBe(true)
  })

  it('allows a different file name', () => {
    expect(
      isDuplicateDocument(
        documents,
        makeFile(
          'another.png',
          'image/png',
        ),
      ),
    ).toBe(false)
  })

  it('distinguishes different file sizes', () => {
    expect(
      isDuplicateDocument(
        documents,
        makeFile(
          'sample.png',
          'image/png',
          200,
        ),
      ),
    ).toBe(false)
  })

  it('distinguishes different modification times', () => {
    expect(
      isDuplicateDocument(
        documents,
        makeFile(
          'sample.png',
          'image/png',
          100,
          2000,
        ),
      ),
    ).toBe(false)
  })
})

describe('createPendingDocument', () => {
  it('preserves the selected identification type', () => {
    const file = makeFile(
      'sample.pdf',
      'application/pdf',
    )

    const document = createPendingDocument(
      file,
      'Passport',
    )

    expect(document.identificationType)
      .toBe('Passport')

    expect(document.file).toBe(file)
  })

  it('generates unique attachment identifiers', () => {
    const file = makeFile(
      'sample.png',
      'image/png',
    )

    const first = createPendingDocument(
      file,
      'National ID',
    )

    const second = createPendingDocument(
      file,
      'National ID',
    )

    expect(first.id).not.toBe(second.id)
  })

  it('uses the configured five-document limit', () => {
    expect(MAX_BORROWER_DOCUMENTS)
      .toBe(5)
  })
})

describe('formatDocumentSize', () => {
  it('formats bytes', () => {
    expect(formatDocumentSize(500))
      .toBe('500 B')
  })

  it('formats kilobytes', () => {
    expect(formatDocumentSize(1500))
      .toBe('1.5 KB')
  })

  it('formats megabytes', () => {
    expect(formatDocumentSize(1_200_000))
      .toBe('1.20 MB')
  })
})

describe('isPdfDocument', () => {
  it('recognizes PDF MIME types', () => {
    expect(
      isPdfDocument(
        makeFile(
          'sample.pdf',
          'application/pdf',
        ),
      ),
    ).toBe(true)
  })

  it('recognizes PDF extensions', () => {
    expect(
      isPdfDocument(
        makeFile('sample.PDF', ''),
      ),
    ).toBe(true)
  })

  it('does not classify images as PDFs', () => {
    expect(
      isPdfDocument(
        makeFile(
          'sample.png',
          'image/png',
        ),
      ),
    ).toBe(false)
  })
})

describe('borrower registration with documents', () => {
  const values = {
    ...borrowerFormDefaults,
    fullName: 'Demonstration Borrower',
  }

  it('retains temporary document attachments', () => {
    const attachment = createPendingDocument(
      makeFile(
        'sample.png',
        'image/png',
      ),
      'National ID',
    )

    const borrower = createDemoBorrower(
      values,
      borrowersMockData,
      [attachment],
    )

    expect(borrower.demoDocuments)
      .toHaveLength(1)

    expect(borrower.demoDocuments?.[0])
      .toEqual(attachment)

    expect(borrower.documents)
      .toEqual([])
  })

  it('allows registration without attachments', () => {
    const borrower = createDemoBorrower(
      values,
      borrowersMockData,
    )

    expect(borrower.demoDocuments)
      .toEqual([])
  })

  it('copies the supplied attachment array', () => {
    const attachments = [
      createPendingDocument(
        makeFile(
          'sample.pdf',
          'application/pdf',
        ),
        'Passport',
      ),
    ]

    const borrower = createDemoBorrower(
      values,
      borrowersMockData,
      attachments,
    )

    expect(borrower.demoDocuments)
      .not.toBe(attachments)

    expect(borrower.demoDocuments)
      .toEqual(attachments)
  })
})