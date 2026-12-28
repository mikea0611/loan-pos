
import {
  useRef,
  useState,
} from 'react'

import {
  UploadCloud,
  FileImage,
  FileText,
  FileCheck,
  Eye,
  Trash2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { cn } from '@/lib/utils'

import BorrowerDocumentPreview
  from './BorrowerDocumentPreview'

import {
  borrowerIdentificationTypes,
} from '../types/borrower.types'

import type {
  BorrowerIdentificationType,
  PendingBorrowerDocument,
} from '../types/borrower.types'

import {
  DOCUMENT_ACCEPT,
  MAX_BORROWER_DOCUMENTS,
  validateBorrowerDocument,
  isDuplicateDocument,
  createPendingDocument,
  formatDocumentSize,
  isPdfDocument,
} from '../utils/borrower-document.utils'

interface BorrowerDocumentUploadProps {
  documents: PendingBorrowerDocument[]
  onDocumentsChange: (
    documents: PendingBorrowerDocument[],
  ) => void
}

export default function BorrowerDocumentUpload({
  documents,
  onDocumentsChange,
}: BorrowerDocumentUploadProps) {
  const fileInputRef =
    useRef<HTMLInputElement>(null)

  const [identificationType, setIdentificationType] =
    useState<BorrowerIdentificationType>(
      'National ID',
    )

  const [errors, setErrors] =
    useState<string[]>([])

  const [isDragging, setIsDragging] =
    useState(false)

  const [previewId, setPreviewId] =
    useState<string | null>(null)

  const selectedDocument =
    documents.find(
      (document) => document.id === previewId,
    )

  const hasReachedLimit =
    documents.length >= MAX_BORROWER_DOCUMENTS

  function handleFiles(files: File[]) {
    const nextDocuments = [...documents]

    const nextErrors: string[] = []

    for (const file of files) {
      const validationError =
        validateBorrowerDocument(file)

      if (validationError) {
        nextErrors.push(
          `${file.name}: ${validationError}`,
        )
        continue
      }

      if (
        isDuplicateDocument(
          nextDocuments,
          file,
        )
      ) {
        nextErrors.push(
          `${file.name}: This file is already attached.`,
        )
        continue
      }

      if (
        nextDocuments.length >=
        MAX_BORROWER_DOCUMENTS
      ) {
        nextErrors.push(
          `${file.name}: A maximum of five documents is allowed.`,
        )
        continue
      }

      nextDocuments.push(
        createPendingDocument(
          file,
          identificationType,
        ),
      )
    }

    onDocumentsChange(nextDocuments)
    setErrors(nextErrors)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function removeDocument(id: string) {
    onDocumentsChange(
      documents.filter(
        (document) => document.id !== id,
      ),
    )

    if (previewId === id) {
      setPreviewId(null)
    }

    setErrors([])
  }

  return (
    <section
      aria-labelledby="legal-documents-heading"
      className="min-w-0 space-y-4 rounded-lg border p-4"
    >
      {/* Section Heading */}
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
          <FileCheck
            className="size-5"
            aria-hidden="true"
          />
        </div>

        <div className="space-y-1">
          <h3
            id="legal-documents-heading"
            className="text-sm font-semibold"
          >
            Legal ID Documents
          </h3>

          <p className="text-xs text-muted-foreground">
            Optional borrower identification.
          </p>
        </div>
      </div>

      {/* Identification Type */}
      <div className="space-y-2">
        <Label htmlFor="identification-type">
          Identification Type
        </Label>

        <Select
          value={identificationType}
          onValueChange={(value) =>
            setIdentificationType(
              value as BorrowerIdentificationType,
            )
          }
        >
          <SelectTrigger
            id="identification-type"
            className="min-h-11 w-full"
          >
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            {borrowerIdentificationTypes.map(
              (type) => (
                <SelectItem
                  key={type}
                  value={type}
                >
                  {type}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={DOCUMENT_ACCEPT}
        multiple
        hidden
        onChange={(event) => {
          handleFiles(
            Array.from(
              event.target.files ?? [],
            ),
          )
        }}
      />

      {/* Upload Area */}
      <button
        type="button"
        disabled={hasReachedLimit}
        aria-label="Attach legal identification documents"
        onClick={() =>
          fileInputRef.current?.click()
        }
        onDragOver={(event) => {
          event.preventDefault()

          if (!hasReachedLimit) {
            setIsDragging(true)
          }
        }}
        onDragLeave={() =>
          setIsDragging(false)
        }
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)

          handleFiles(
            Array.from(
              event.dataTransfer.files,
            ),
          )
        }}
        className={cn(
          'flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed p-5 text-center transition-colors',
          isDragging
            ? 'border-primary bg-primary-light/60'
            : 'border-border hover:border-primary/60 hover:bg-muted/50',
          hasReachedLimit &&
            'cursor-not-allowed opacity-50',
        )}
      >
        <div className="flex size-11 items-center justify-center rounded-full bg-primary-light text-primary">
          <UploadCloud
            className="size-5"
            aria-hidden="true"
          />
        </div>

        <span className="text-sm font-medium text-primary">
          {hasReachedLimit
            ? 'Document limit reached'
            : 'Click to upload or drag and drop'}
        </span>

        <span className="text-xs text-muted-foreground">
          JPG, JPEG, PNG or PDF
        </span>

        <span className="text-xs text-muted-foreground">
          Maximum 5 MB per file
        </span>
      </button>

      {/* Validation Errors */}
      {errors.length > 0 && (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3"
        >
          {errors.map((error, index) => (
            <div
              key={`${index}-${error}`}
              className="flex items-start gap-2"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />

              <p className="break-all text-xs text-destructive">
                {error}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Document Count */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">
          Attached documents
        </p>

        <span
          aria-live="polite"
          className="text-xs text-muted-foreground"
        >
          {documents.length}
          {' / '}
          {MAX_BORROWER_DOCUMENTS}
        </span>
      </div>

      {/* Document List */}
      {documents.length === 0 ? (
        <p className="py-2 text-center text-xs text-muted-foreground">
          No documents attached.
        </p>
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
                className="flex min-w-0 items-center gap-2 rounded-md border p-3"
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
                  aria-label={`Preview ${document.file.name}`}
                  className="size-8 shrink-0"
                  onClick={() =>
                    setPreviewId(document.id)
                  }
                >
                  <Eye className="size-4" />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${document.file.name}`}
                  className="size-8 shrink-0 text-destructive hover:text-destructive"
                  onClick={() =>
                    removeDocument(document.id)
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            )
          })}
        </div>
      )}

      {/* Document Preview */}
      {selectedDocument && (
        <BorrowerDocumentPreview
          key={selectedDocument.id}
          document={selectedDocument}
          onClose={() => setPreviewId(null)}
        />
      )}

      {/* Privacy Notice */}
      <div className="flex items-start gap-2 rounded-md bg-muted/60 p-3">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />

        <p className="text-xs leading-relaxed text-muted-foreground">
          Identification documents are optional.
          During development, use fictional
          sample files only. Documents are not
          yet uploaded to private storage.
        </p>
      </div>
    </section>
  )
}
