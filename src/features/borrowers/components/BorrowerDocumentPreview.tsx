
import { useEffect, useRef } from 'react'

import {
  ExternalLink,
  FileText,
  X,
} from 'lucide-react'

import { Button } from '@/components/ui/button'

import type {
  PendingBorrowerDocument,
} from '../types/borrower.types'

import {
  isPdfDocument,
  formatDocumentSize,
} from '../utils/borrower-document.utils'

interface BorrowerDocumentPreviewProps {
  document: PendingBorrowerDocument
  onClose: () => void
}

export default function BorrowerDocumentPreview({
  document,
  onClose,
}: BorrowerDocumentPreviewProps) {
  const imageRef = useRef<HTMLImageElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const linkRef = useRef<HTMLAnchorElement>(null)

  const isPdf = isPdfDocument(document.file)

  useEffect(() => {
    const url = URL.createObjectURL(document.file)

    const image = imageRef.current
    const iframe = iframeRef.current
    const link = linkRef.current

    if (image) {
      image.src = url
    }

    if (iframe) {
      iframe.src = url
    }

    if (link) {
      link.href = url
    }

    return () => {
      if (image) {
        image.removeAttribute('src')
      }

      if (iframe) {
        iframe.removeAttribute('src')
      }

      if (link) {
        link.removeAttribute('href')
      }

      URL.revokeObjectURL(url)
    }
  }, [document.file, isPdf])

  return (
    <section
      aria-label="Document preview"
      className="min-w-0 space-y-3 rounded-lg border bg-card p-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            Document Preview
          </p>

          <p className="break-all text-xs text-muted-foreground">
            {document.file.name}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close document preview"
          onClick={onClose}
          className="shrink-0"
        >
          <X className="size-4" />
        </Button>
      </div>

      {isPdf ? (
        <div className="space-y-3">
          <iframe
            ref={iframeRef}
            title="Borrower PDF preview"
            sandbox=""
            className="h-[280px] w-full rounded-md border bg-muted sm:h-[350px]"
          />

          <a
            ref={linkRef}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline"
          >
            <ExternalLink className="size-3" />
            Open PDF in a new tab
          </a>

          <p className="text-xs text-muted-foreground">
            If the embedded PDF is not
            displayed, open it in a new tab.
          </p>
        </div>
      ) : (
        <div className="flex justify-center rounded-md bg-muted p-2">
          <img
            ref={imageRef}
            alt={`Preview of ${document.file.name}`}
            className="max-h-[300px] max-w-full rounded-md object-contain"
          />
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <FileText className="size-4 shrink-0" />

        <span>
          {document.identificationType}
          {' · '}
          {formatDocumentSize(document.file.size)}
        </span>
      </div>
    </section>
  )
}
