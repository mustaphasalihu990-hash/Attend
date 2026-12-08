import { useEffect, useRef } from 'react'
import { Icon } from './Icons'

type ActionDialogProps = {
  open: boolean
  kind: 'submit' | 'reset'
  fullName: string
  registrationNumber: string
  receiptName: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function ActionDialog({
  open,
  kind,
  fullName,
  registrationNumber,
  receiptName,
  busy = false,
  onCancel,
  onConfirm,
}: ActionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const isSubmission = kind === 'submit'

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      aria-labelledby="confirmation-title"
      className="confirmation-dialog"
      onClose={() => {
        if (open) onCancel()
      }}
      ref={dialogRef}
    >
      <div className="dialog-topline">
        <span className="dialog-icon"><Icon name={isSubmission ? 'document' : 'refresh'} size={21} /></span>
        <span className="eyebrow">{isSubmission ? 'FINAL CHECK' : 'RESET FORM'}</span>
      </div>
      <h2 id="confirmation-title">
        {isSubmission ? 'Review your details' : 'Clear this form?'}
      </h2>
      <p className="dialog-description">
        {isSubmission
          ? 'Please make sure everything looks right before you continue.'
          : 'Your name, registration number and attached receipt will be removed.'}
      </p>

      {isSubmission && (
        <dl className="review-list">
          <div><dt>Full name</dt><dd>{fullName}</dd></div>
          <div><dt>Registration number</dt><dd>{registrationNumber}</dd></div>
          <div><dt>Receipt file</dt><dd>{receiptName}</dd></div>
        </dl>
      )}

      <p className="dialog-note">
        <Icon name="info" size={17} />
        {isSubmission
          ? 'Your details and receipt will be uploaded to the shared portal for owner review. Payment will not be verified.'
          : 'This action cannot be undone.'}
      </p>

      <div className="dialog-actions">
        <button autoFocus className="button button-secondary" onClick={onCancel} type="button">
          {isSubmission ? 'Go back' : 'Keep editing'}
        </button>
        <button
          className="button button-primary"
          disabled={busy}
          onClick={onConfirm}
          type="button"
        >
          {busy ? 'Preparing…' : isSubmission ? 'Confirm submission' : 'Clear form'}
        </button>
      </div>
    </dialog>
  )
}
