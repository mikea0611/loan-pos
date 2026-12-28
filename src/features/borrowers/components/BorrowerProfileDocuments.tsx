
import { useState } from 'react'

import {
  ShieldCheck,
  FileText,
  FileImage,
  Eye,
} from 'lucide-react'

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'

import EmptyState from '@/components/shared/EmptyState'

import BorrowerDocumentPreview
  from './BorrowerDocumentPreview'

import {
  formatDocumentSize,
  isPdfDocument,
  MAX_BORROWER_DOCUMENTS,
} from '../utils/borrower-document.utils'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowerProfileDocumentsProps {
  borrower: BorrowerProfile
}

export default function BorrowerProfileDocuments({
  borrower,
}: BorrowerProfileDocumentsProps) {
  const [previewId, setPreviewId] =
    useState<string | null>(null)

  const documents =
    borrower.demoDocuments ?? []

  const selectedDocument =
    documents.find(
      (document) => document.id === previewId,
    )

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck
              className="size-5 text-primary"
              aria-hidden="true"
            />

            Legal ID Documents
          </CardTitle>

          <span className="shrink-0 text-xs text-muted-foreground">
            {documents.length}
            {' / '}
            {MAX_BORROWER_DOCUMENTS}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {documents.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No documents attached"
            description="Optional identification documents will appear here."
          />
        ) : (
          <div className="space-y-2">
            {documents.map((document) => {
              const DocumentIcon =
                isPdfDocument(document.file)
                  ? FileText
                  : FileImage

              return (
                <div
                  key={document.id}
                  className="flex min-w-0 items-center gap-3 rounded-lg border p-3"
                >
                  <DocumentIcon
                    className="size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="break-all text-sm font-medium">
                      {document.file.name}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {document.identificationType}
                      {' · '}
                      {formatDocumentSize(
                        document.file.size,
                      )}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    aria-label={`Preview ${document.file.name}`}
                    onClick={() =>
                      setPreviewId(document.id)
                    }
                  >
                    <Eye className="size-4" />
                  </Button>
                </div>
              )
            })}
          </div>
        )}

        {selectedDocument && (
          <BorrowerDocumentPreview
            key={selectedDocument.id}
            document={selectedDocument}
            onClose={() => setPreviewId(null)}
          />
        )}

        <div className="flex items-start gap-2 rounded-md bg-muted/60 p-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />

          <p className="text-xs leading-relaxed text-muted-foreground">
            Development preview only.
            Attached documents are temporarily
            retained in application memory.
            Private storage is not yet connected.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
