
import type {
  PendingBorrowerDocument,
  BorrowerIdentificationType,
} from '../types/borrower.types'

export const MAX_DOCUMENT_SIZE = 5_000_000

export const MAX_BORROWER_DOCUMENTS = 5

export const ACCEPTED_DOCUMENT_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const

export const DOCUMENT_ACCEPT =
  '.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf'

export function validateBorrowerDocument(
  file: File,
): string | null {
  const extension =
    file.name.split('.').pop()?.toLowerCase()

  const expectedMimeTypes: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    pdf: 'application/pdf',
  }

  if (
    !extension ||
    !expectedMimeTypes[extension]
  ) {
    return 'Only JPG, JPEG, PNG and PDF files are allowed.'
  }

  if (
    file.type &&
    file.type !== expectedMimeTypes[extension]
  ) {
    return 'The file type does not match its extension.'
  }

  if (file.size === 0) {
    return 'The selected file is empty.'
  }

  if (file.size > MAX_DOCUMENT_SIZE) {
    return 'The file exceeds the maximum size of 5 MB.'
  }

  return null
}

export function isDuplicateDocument(
  documents: PendingBorrowerDocument[],
  file: File,
): boolean {
  return documents.some(
    (document) =>
      document.file.name === file.name &&
      document.file.size === file.size &&
      document.file.lastModified ===
        file.lastModified,
  )
}

export function createPendingDocument(
  file: File,
  identificationType: BorrowerIdentificationType,
): PendingBorrowerDocument {
  return {
    id: crypto.randomUUID(),
    identificationType,
    file,
  }
}

export function formatDocumentSize(
  bytes: number,
): string {
  if (bytes < 1000) {
    return `${bytes} B`
  }

  if (bytes < 1_000_000) {
    return `${(bytes / 1000).toFixed(1)} KB`
  }

  return `${(bytes / 1_000_000).toFixed(2)} MB`
}

export function isPdfDocument(
  file: File,
): boolean {
  return (
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf')
  )
}
