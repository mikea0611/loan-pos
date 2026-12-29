
import {
  canArchiveBorrower,
} from './borrower.utils'

import {
  borrowerSchema,
  borrowerArchiveSchema,
} from '../schemas/borrower.schema'

import type {
  BorrowerFormValues,
} from '../schemas/borrower.schema'

import type {
  BorrowerProfile,
  PendingBorrowerDocument,
  BorrowerManagementEvent,
  BorrowerManagementAction,
} from '../types/borrower.types'

function createManagementEvent(
  borrowerId: string,
  action: BorrowerManagementAction,
  previousValues: Record<string, unknown>,
  updatedValues: Record<string, unknown>,
  reason: string | null = null,
): BorrowerManagementEvent {
  return {
    id: crypto.randomUUID(),
    borrowerId,
    action,
    occurredAt: new Date().toISOString(),
    reason,
    previousValues,
    updatedValues,
  }
}

function getPersonalInformation(
  borrower: BorrowerProfile,
) {
  return {
    fullName: borrower.fullName,
    contactNumber: borrower.contactNumber,
    address: borrower.address,
    remarks: borrower.remarks,
  }
}

export function updateDemoBorrower(
  borrower: BorrowerProfile,
  values: BorrowerFormValues,
  documents: PendingBorrowerDocument[],
): BorrowerProfile {
  if (borrower.status === 'Archived') {
    throw new Error(
      'Archived borrowers must be restored before editing.',
    )
  }

  const validated = borrowerSchema.parse(values)

  const updatedInformation = {
    fullName: validated.fullName
      .trim()
      .replace(/\s+/g, ' '),

    contactNumber:
      validated.contactNumber.trim() || null,

    address:
      validated.address.trim() || null,

    remarks:
      validated.remarks.trim() || null,
  }

  const event = createManagementEvent(
    borrower.id,
    'Edited',
    {
      ...getPersonalInformation(borrower),

      documentIds:
        (borrower.demoDocuments ?? []).map(
          (document) => document.id,
        ),
    },
    {
      ...updatedInformation,

      documentIds: documents.map(
        (document) => document.id,
      ),
    },
  )

  return {
    ...borrower,
    ...updatedInformation,

    demoDocuments: [...documents],

    updatedAt: event.occurredAt,

    managementHistory: [
      event,
      ...(borrower.managementHistory ?? []),
    ],
  }
}

export function archiveDemoBorrower(
  borrower: BorrowerProfile,
  reason: string,
): BorrowerProfile {
  if (!canArchiveBorrower(borrower)) {
    throw new Error(
      'This borrower is not eligible for archiving.',
    )
  }

  const validated =
    borrowerArchiveSchema.parse({ reason })

  const event = createManagementEvent(
    borrower.id,
    'Archived',
    {
      status: borrower.status,
      archivedAt: borrower.archivedAt,
      archiveReason: borrower.archiveReason,
    },
    {
      status: 'Archived',
      archiveReason: validated.reason,
    },
    validated.reason,
  )

  return {
    ...borrower,

    status: 'Archived',

    archivedAt: event.occurredAt,

    archiveReason: validated.reason,

    updatedAt: event.occurredAt,

    managementHistory: [
      event,
      ...(borrower.managementHistory ?? []),
    ],
  }
}

export function restoreDemoBorrower(
  borrower: BorrowerProfile,
): BorrowerProfile {
  if (borrower.status !== 'Archived') {
    throw new Error(
      'Only archived borrowers can be restored.',
    )
  }

  const event = createManagementEvent(
    borrower.id,
    'Restored',
    {
      status: borrower.status,
      archivedAt: borrower.archivedAt,
      archiveReason: borrower.archiveReason,
    },
    {
      status: 'Active',
      archivedAt: null,
      archiveReason: null,
    },
  )

  return {
    ...borrower,

    status: 'Active',

    archivedAt: null,

    archiveReason: null,

    updatedAt: event.occurredAt,

    managementHistory: [
      event,
      ...(borrower.managementHistory ?? []),
    ],
  }
}
