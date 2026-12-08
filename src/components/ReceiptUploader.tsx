import { useRef, useState } from 'react'
import { Icon } from './Icons'

type ReceiptUploaderProps = {
  file: File | null
  previewUrl: string | null
  error?: string
  disabled?: boolean
  onChange: (file: File | null) => void
}

function formatFileSize(size: number) {
  if (size === 0) return '0 bytes'
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function isImageReceipt(file: File) {
  return /\.(jpe?g|png)$/i.test(file.name)
}

export function ReceiptUploader({ file, previewUrl, error, disabled = false, onChange }: ReceiptUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  function chooseFile(selected: File | undefined) {
    if (selected) onChange(selected)
  }

  return (
    <div className="field receipt-field">
      <div className="field-heading">
        <label htmlFor="receipt-upload">
          Attendance fee receipt <span className="required-mark">*</span>
        </label>
        <span className="field-step">03</span>
      </div>
      <p className="field-hint" id="receipt-help">
        Add a clear image or PDF of your payment receipt.
      </p>

      <label
        className={`upload-zone${isDragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}${error ? ' has-error' : ''}`}
        htmlFor="receipt-upload"
        onDragEnter={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          setIsDragging(false)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)
          chooseFile(event.dataTransfer.files[0])
        }}
      >
        <input
          ref={inputRef}
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          aria-describedby={`receipt-help${error ? ' receipt-error' : ''}`}
          aria-invalid={Boolean(error)}
          aria-label="Choose attendance fee receipt"
          className="file-input-overlay"
          disabled={disabled}
          id="receipt-upload"
          name="receipt"
          onChange={(event) => {
            chooseFile(event.currentTarget.files?.[0])
            event.currentTarget.value = ''
          }}
          required
          type="file"
        />
        {file ? (
          <div className="selected-file">
            {previewUrl ? (
              <img alt="Preview of selected receipt" className="receipt-thumbnail" src={previewUrl} />
            ) : (
              <span className="file-type-icon">
                <Icon name="document" size={22} />
                <span>PDF</span>
              </span>
            )}
            <span className="selected-file-copy">
              <strong className="selected-file-name">{file.name}</strong>
              <span>{formatFileSize(file.size)} · {isImageReceipt(file) ? 'Image receipt' : 'PDF document'}</span>
            </span>
            <span className="replace-label">Replace file</span>
          </div>
        ) : (
          <span className="upload-empty">
            <span className="upload-icon"><Icon name="upload" size={21} /></span>
            <span className="upload-copy">
              <strong>Drag your receipt here</strong>
              <span>or <span className="text-link">browse files</span></span>
            </span>
          </span>
        )}
      </label>

      {file && (
        <div className="file-actions">
          <span className="file-ready"><Icon name="checkCircle" size={16} /> Receipt ready to preview</span>
          <button
            className="text-button remove-file"
            disabled={disabled}
            onClick={() => onChange(null)}
            type="button"
          >
            Remove
          </button>
        </div>
      )}

      {error && <p className="field-error" id="receipt-error" role="alert">{error}</p>}
      <p className="upload-restrictions">PDF, JPG, JPEG or PNG · Maximum file size 5 MB</p>
    </div>
  )
}
