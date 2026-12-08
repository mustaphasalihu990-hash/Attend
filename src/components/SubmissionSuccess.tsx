import { Icon } from './Icons'
import type { StudentSubmission } from '../schemas/studentSubmission'

type SubmissionSuccessProps = {
  submission: StudentSubmission
  reference: string
  message: string
  onSubmitAnother: () => void
}

export function SubmissionSuccess({
  submission,
  reference,
  message,
  onSubmitAnother,
}: SubmissionSuccessProps) {
  return (
    <section aria-labelledby="success-title" className="success-card" role="status">
      <span className="success-icon"><Icon name="check" size={31} /></span>
      <span className="eyebrow">SUBMISSION SAVED</span>
      <h2 id="success-title">{message}</h2>
      <p className="success-copy">
        Your details and receipt are now in the shared portal for the authorized owner to review. Payment has not been verified.
      </p>
      <div className="mock-reference">
        <span>SUBMISSION REFERENCE</span>
        <strong>{reference}</strong>
      </div>
      <dl className="success-details">
        <div><dt>Student</dt><dd>{submission.fullName}</dd></div>
        <div><dt>Registration number</dt><dd>{submission.registrationNumber}</dd></div>
        <div><dt>Receipt attached</dt><dd>{submission.receipt?.name ?? 'No file selected'}</dd></div>
      </dl>
      <button className="button button-primary success-return" onClick={onSubmitAnother} type="button">
        <Icon name="refresh" size={17} />
        Submit another receipt
      </button>
    </section>
  )
}
