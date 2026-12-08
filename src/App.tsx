import { useEffect, useRef, useState, type FormEvent } from 'react'
import './App.css'
import { ActionDialog } from './components/ActionDialog'
import { BrandMark } from './components/BrandMark'
import { Icon } from './components/Icons'
import { OwnerSubmissionsCloud } from './components/OwnerSubmissionsCloud'
import { ReceiptUploader } from './components/ReceiptUploader'
import { StatusShowcase } from './components/StatusShowcase'
import { SubmissionSuccess } from './components/SubmissionSuccess'
import {
  fullNameSchema,
  receiptSchema,
  registrationNumberSchema,
  studentSubmissionSchema,
  type StudentSubmission,
  type SubmissionErrors,
} from './schemas/studentSubmission'
import { saveSubmission } from './supabaseSubmissions'

type SubmissionStatus = 'idle' | 'submitting' | 'success'

function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="hero-section" id="home">
      <div className="hero-copy">
        <span className="hero-kicker"><span className="kicker-dot" /> PHYSIOLOGY DEPARTMENT</span>
        <h1 id="hero-title">A clearer way to submit your <span>payment evidence.</span></h1>
        <p className="hero-description">
          Keep your attendance fee receipt and student details together in one simple submission flow.
        </p>
        <div className="hero-actions">
          <a className="button button-primary hero-cta" href="#submit">
            Submit Payment Receipt <Icon name="arrowRight" size={18} />
          </a>
          <span className="hero-note"><Icon name="shield" size={16} /> Shared private portal</span>
        </div>
        <div className="hero-points">
          <span><span className="point-check"><Icon name="check" size={13} /></span> Simple, guided steps</span>
          <span><span className="point-check"><Icon name="check" size={13} /></span> PDF and image receipts</span>
        </div>
      </div>

      <div aria-hidden="true" className="hero-art">
        <div className="art-glow" />
        <div className="art-orbit orbit-one" />
        <div className="art-orbit orbit-two" />
        <div className="art-top-label"><span className="art-pulse" /> PHYSIOPROOF PORTAL</div>
        <div className="receipt-art">
          <div className="receipt-art-head">
            <span className="receipt-art-icon"><Icon name="activity" size={18} /></span>
            <span><strong>Fee receipt</strong><small>Attendance payment</small></span>
            <span className="receipt-art-menu">···</span>
          </div>
          <div className="receipt-art-rule" />
          <span className="receipt-art-label">PAYMENT EVIDENCE</span>
          <div className="receipt-art-lines"><i /><i /><i /></div>
          <div className="receipt-art-rule" />
          <div className="receipt-art-bottom">
            <span className="receipt-art-stamp"><Icon name="check" size={17} /></span>
            <span><strong>Ready to review</strong><small>Example preview only</small></span>
          </div>
        </div>
        <div className="art-note"><span className="art-note-icon"><Icon name="shield" size={18} /></span><span><strong>Private receipt storage</strong><small>Available to the owner</small></span></div>
        <span className="art-cross cross-one">+</span>
        <span className="art-cross cross-two">+</span>
      </div>
    </section>
  )
}

function App() {
  const [fullName, setFullName] = useState('')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [receipt, setReceipt] = useState<File | null>(null)
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null)
  const [errors, setErrors] = useState<SubmissionErrors>({})
  const [submissionStatus, setSubmissionStatus] = useState<SubmissionStatus>('idle')
  const [confirmationDialogOpen, setConfirmationDialogOpen] = useState(false)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [mockReference, setMockReference] = useState('')
  const [pendingSubmission, setPendingSubmission] = useState<StudentSubmission | null>(null)
  const [completedSubmission, setCompletedSubmission] = useState<StudentSubmission | null>(null)
  const [submissionSaveError, setSubmissionSaveError] = useState('')
  const [submissionRevision, setSubmissionRevision] = useState(0)
  const previewUrlRef = useRef<string | null>(null)

  const hasEnteredDetails = Boolean(fullName.trim() || registrationNumber.trim() || receipt)
  const isSubmitting = submissionStatus === 'submitting'

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
  }, [])

  function clearReceiptPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
    setReceiptPreviewUrl(null)
  }

  function setFieldError(field: keyof SubmissionErrors, result: { success: boolean; error?: { issues: { message: string }[] } }) {
    setErrors((previous) => {
      if (result.success) {
        const next = { ...previous }
        delete next[field]
        return next
      }

      return { ...previous, [field]: result.error?.issues[0]?.message ?? 'Check this field and try again.' }
    })
  }

  function handleFullNameChange(value: string) {
    setFullName(value)
    if (errors.fullName) setFieldError('fullName', fullNameSchema.safeParse(value))
  }

  function handleRegistrationNumberChange(value: string) {
    setRegistrationNumber(value)
    if (errors.registrationNumber) {
      setFieldError('registrationNumber', registrationNumberSchema.safeParse(value))
    }
  }

  function handleReceiptChange(file: File | null) {
    clearReceiptPreview()
    setReceipt(file)
    if (!file) {
      setErrors((previous) => {
        const next = { ...previous }
        delete next.receipt
        return next
      })
      return
    }
    const result = receiptSchema.safeParse(file)
    setFieldError('receipt', result)
    if (
      result.success &&
      /\.(jpe?g|png)$/i.test(file.name)
    ) {
      const objectUrl = URL.createObjectURL(file)
      previewUrlRef.current = objectUrl
      setReceiptPreviewUrl(objectUrl)
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = studentSubmissionSchema.safeParse({ fullName, registrationNumber, receipt })

    if (!result.success) {
      const nextErrors: SubmissionErrors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0]
        if (
          (field === 'fullName' || field === 'registrationNumber' || field === 'receipt') &&
          !nextErrors[field]
        ) {
          nextErrors[field] = issue.message
        }
      }

      setErrors(nextErrors)
      const firstInvalidField = ['fullName', 'registrationNumber', 'receipt'].find(
        (field) => nextErrors[field as keyof SubmissionErrors],
      )
      if (firstInvalidField) {
        window.requestAnimationFrame(() => {
          document.getElementById(firstInvalidField)?.focus()
        })
      }
      return
    }

    setErrors({})
    setSubmissionSaveError('')
    setPendingSubmission(result.data)
    setConfirmationDialogOpen(true)
  }

  async function completeSubmission() {
    const submission = pendingSubmission
    if (!submission?.receipt) return

    setConfirmationDialogOpen(false)
    setSubmissionStatus('submitting')
    const id = crypto.randomUUID()
    const reference = `PP-${id.replace(/-/g, '').slice(0, 10).toUpperCase()}`

    try {
      await saveSubmission({
        fullName: submission.fullName,
        registrationNumber: submission.registrationNumber,
        receipt: submission.receipt,
        id,
        reference,
      })
      setSubmissionRevision((revision) => revision + 1)
      setSuccessMessage('Your submission has been saved to the shared portal.')
      setMockReference(reference)
      setCompletedSubmission(submission)
      setSubmissionStatus('success')
    } catch (error) {
      setSubmissionStatus('idle')
      setSubmissionSaveError(
        error instanceof Error
          ? error.message
          : 'An unexpected error prevented your submission. Your details are still on the form; please try again.',
      )
    }
  }

  function resetForm() {
    setFullName('')
    setRegistrationNumber('')
    setReceipt(null)
    clearReceiptPreview()
    setErrors({})
    setSubmissionStatus('idle')
    setConfirmationDialogOpen(false)
    setResetDialogOpen(false)
    setSuccessMessage('')
    setMockReference('')
    setSubmissionSaveError('')
    setPendingSubmission(null)
    setCompletedSubmission(null)
  }

  function requestReset() {
    if (hasEnteredDetails) {
      setResetDialogOpen(true)
    } else {
      resetForm()
    }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <div className="site-nav">
          <BrandMark />
          <nav aria-label="Main navigation" className="nav-links">
            <a href="#home">Home</a>
            <a href="#submit">Submit Receipt</a>
            <a href="#about">About</a>
            <a href="#support">Support</a>
          </nav>
          <a className="nav-submit" href="#submit">Start submission <Icon name="arrowRight" size={16} /></a>
        </div>
      </header>

      <main id="main-content">
        <div className="page-shell">
          <HeroSection />
          <div aria-label="Submission steps" className="steps-strip">
            <span className="steps-label">A simple process</span>
            <span className="step-item"><span>01</span> Your details</span>
            <span className="step-connector" />
            <span className="step-item"><span>02</span> Attach receipt</span>
            <span className="step-connector" />
            <span className="step-item"><span>03</span> Review & confirm</span>
          </div>

          <section aria-labelledby="submission-title" className="submission-section" id="submit">
            <div className="submission-intro">
              <span className="eyebrow">PAYMENT EVIDENCE</span>
              <h2 id="submission-title">Submit your receipt</h2>
              <p>Fill in your details and attach the receipt for your attendance fee.</p>
            </div>

            <div className="submission-layout">
              <div className="form-card">
                {submissionStatus === 'success' && completedSubmission ? (
                  <SubmissionSuccess
                    message={successMessage}
                    onSubmitAnother={resetForm}
                    reference={mockReference}
                    submission={completedSubmission}
                  />
                ) : (
                  <>
                    <div className="form-card-header">
                      <div>
                        <span className="form-eyebrow">STUDENT INFORMATION</span>
                        <h3>Receipt submission</h3>
                      </div>
                      <button
                        className="reset-button"
                        disabled={isSubmitting}
                        onClick={requestReset}
                        type="button"
                      >
                        <Icon name="refresh" size={15} /> Reset form
                      </button>
                    </div>

                    <form aria-labelledby="form-title" noValidate onSubmit={handleFormSubmit}>
                      {submissionSaveError && <p className="field-error" role="alert">{submissionSaveError}</p>}
                      <fieldset className="form-fields" disabled={isSubmitting}>
                        <legend className="visually-hidden">Student and payment receipt details</legend>
                        <div className="field">
                          <div className="field-heading">
                            <label htmlFor="fullName">Full name <span className="required-mark">*</span></label>
                            <span className="field-step">01</span>
                          </div>
                          <p className="field-hint" id="full-name-help">Enter your name as you would like it recorded.</p>
                          <input
                            aria-describedby={`full-name-help${errors.fullName ? ' full-name-error' : ''}`}
                            aria-invalid={Boolean(errors.fullName)}
                            autoComplete="name"
                            className={`text-input${errors.fullName ? ' input-error' : ''}`}
                            id="fullName"
                            minLength={2}
                            name="fullName"
                            onChange={(event) => handleFullNameChange(event.target.value)}
                            placeholder="Your full name"
                            required
                            value={fullName}
                          />
                          {errors.fullName && <p className="field-error" id="full-name-error" role="alert">{errors.fullName}</p>}
                        </div>

                        <div className="field">
                          <div className="field-heading">
                            <label htmlFor="registrationNumber">Registration number <span className="required-mark">*</span></label>
                            <span className="field-step">02</span>
                          </div>
                          <p className="field-hint" id="registration-help">Use your student registration or matriculation number.</p>
                          <input
                            aria-describedby={`registration-help${errors.registrationNumber ? ' registration-error' : ''}`}
                            aria-invalid={Boolean(errors.registrationNumber)}
                            autoCapitalize="none"
                            autoComplete="off"
                            className={`text-input${errors.registrationNumber ? ' input-error' : ''}`}
                            id="registrationNumber"
                            name="registrationNumber"
                            onChange={(event) => handleRegistrationNumberChange(event.target.value)}
                            placeholder="Your registration number"
                            required
                            spellCheck={false}
                            value={registrationNumber}
                          />
                          {errors.registrationNumber && <p className="field-error" id="registration-error" role="alert">{errors.registrationNumber}</p>}
                        </div>

                        <ReceiptUploader
                          disabled={isSubmitting}
                          error={errors.receipt}
                          file={receipt}
                          onChange={handleReceiptChange}
                          previewUrl={receiptPreviewUrl}
                        />
                      </fieldset>

                      <div className="form-divider" />
                      <div className="form-submit-area">
                        <p className="form-privacy"><Icon name="shield" size={16} /> Stored securely for the authorized owner.</p>
                        <button className="button button-primary submit-button" disabled={isSubmitting} type="submit">
                          {isSubmitting ? (
                            <><span aria-hidden="true" className="spinner" /> Uploading securely…</>
                          ) : (
                            <>Review submission <Icon name="arrowRight" size={17} /></>
                          )}
                        </button>
                        {isSubmitting && <p className="submitting-note" role="status">Sending your details and receipt to the shared portal…</p>}
                      </div>
                    </form>
                  </>
                )}
              </div>

              <aside aria-label="Submission information" className="submission-aside">
                <OwnerSubmissionsCloud refreshKey={submissionRevision} />
                <article className="aside-card privacy-card">
                  <span className="aside-icon"><Icon name="shield" size={21} /></span>
                  <h3>Your information stays yours.</h3>
                  <p>Submissions are stored in a shared private portal so the authorized owner can review them from any device.</p>
                  <ul className="privacy-points">
                    <li><Icon name="check" size={14} /> Shared across student devices</li>
                    <li><Icon name="check" size={14} /> Receipts kept in private storage</li>
                    <li><Icon name="check" size={14} /> No payment verification</li>
                  </ul>
                </article>
                <article className="aside-card process-card">
                  <span className="eyebrow">WHAT HAPPENS NEXT?</span>
                  <h3>You're in control.</h3>
                  <ol className="process-list">
                    <li><span>1</span><p>Enter your student details.</p></li>
                    <li><span>2</span><p>Choose and preview a receipt file.</p></li>
                    <li><span>3</span><p>Review and save your submission.</p></li>
                  </ol>
                  <p className="process-footnote">The owner can review submissions in the private portal. This form does not verify payment.</p>
                </article>
              </aside>
            </div>
          </section>

          <StatusShowcase />

          <section aria-labelledby="about-title" className="about-section" id="about">
            <div className="about-heading">
              <span className="eyebrow">ABOUT PHYSIOPROOF</span>
              <h2 id="about-title">A thoughtful first step.</h2>
              <p>
                PhysioProof securely collects attendance fee payment evidence for Physiology students to be reviewed by the authorized owner.
              </p>
            </div>
            <div className="about-details">
              <article><span className="about-icon"><Icon name="document" size={19} /></span><h3>One clear place</h3><p>Student details and receipt preview stay together while you complete the form.</p></article>
              <article><span className="about-icon"><Icon name="info" size={19} /></span><h3>Honest by design</h3><p>All confirmations and status labels are examples, not departmental decisions.</p></article>
            </div>
          </section>
        </div>
      </main>

      <footer className="site-footer" id="support">
        <div className="footer-inner">
          <div className="footer-brand"><BrandMark compact /><p>Your Payment Evidence, Organized.</p></div>
          <div className="footer-message">
            <span><Icon name="info" size={17} /> Submissions require owner review</span>
            <p>For real payment questions, use your department's official support channel.</p>
          </div>
          <a className="back-to-top" href="#home">Back to top <Icon name="arrowDown" size={15} /></a>
        </div>
        <div className="footer-bottom">
          <span>© PhysioProof · PHYSIOLOGY</span>
          <span>Receipt storage does not mean payment has been verified.</span>
        </div>
      </footer>

      <ActionDialog
        fullName={pendingSubmission?.fullName ?? fullName.trim()}
        kind="submit"
        onCancel={() => setConfirmationDialogOpen(false)}
        onConfirm={completeSubmission}
        open={confirmationDialogOpen}
        receiptName={pendingSubmission?.receipt?.name ?? receipt?.name ?? ''}
        registrationNumber={pendingSubmission?.registrationNumber ?? registrationNumber.trim()}
        busy={isSubmitting}
      />
      <ActionDialog
        fullName={fullName}
        kind="reset"
        onCancel={() => setResetDialogOpen(false)}
        onConfirm={resetForm}
        open={resetDialogOpen}
        receiptName={receipt?.name ?? ''}
        registrationNumber={registrationNumber}
      />
    </>
  )
}

export default App
