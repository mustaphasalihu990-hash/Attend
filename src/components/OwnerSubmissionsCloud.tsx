import { useEffect, useState, type FormEvent } from 'react'
import {
  getReceiptDownloadUrl,
  getSubmissions,
  isSubmissionAdmin,
  subscribeToSubmissions,
  type StoredSubmission,
} from '../supabaseSubmissions'
import { getSupabaseClient } from '../supabaseClient'
import { Icon } from './Icons'

type AccessState =
  | 'closed'
  | 'checking'
  | 'signing-in'
  | 'updating-password'
  | 'signed-out'
  | 'unlocked'
  | 'change-password'
  | 'error'

function messageFor(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

function ReceiptDownload({ submission }: { submission: StoredSubmission }) {
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)

  async function downloadReceipt() {
    setError('')
    setDownloading(true)
    try {
      const url = await getReceiptDownloadUrl(submission)
      window.location.assign(url)
    } catch (downloadError) {
      setError(messageFor(downloadError, 'Could not download this receipt.'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <button className="owner-download" disabled={downloading} onClick={() => void downloadReceipt()} type="button">
        <Icon name="download" size={15} /> {downloading ? 'Preparing receipt…' : `Download ${submission.receiptName}`}
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </>
  )
}

export function OwnerSubmissionsCloud({ refreshKey }: { refreshKey: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const [accessState, setAccessState] = useState<AccessState>('closed')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [submissions, setSubmissions] = useState<StoredSubmission[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (accessState !== 'unlocked') return

    let active = true
    const refresh = () => {
      void getSubmissions()
        .then((records) => {
          if (active) {
            setSubmissions(records)
            setError('')
          }
        })
        .catch((loadError: unknown) => {
          if (active) setError(messageFor(loadError, 'Could not load submissions.'))
        })
    }

    refresh()
    const closeChannel = subscribeToSubmissions(refresh, (message) => {
      if (active) setError(message)
    })
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      closeChannel()
      window.removeEventListener('focus', refresh)
    }
  }, [accessState, refreshKey])

  async function openOwnerView() {
    setIsOpen(true)
    setAccessState('checking')
    setError('')
    try {
      const { data, error: sessionError } = await getSupabaseClient().auth.getSession()
      if (sessionError) throw sessionError
      if (!data.session) {
        setAccessState('signed-out')
        return
      }

      if (await isSubmissionAdmin()) {
        setAccessState('unlocked')
      } else {
        const { error: signOutError } = await getSupabaseClient().auth.signOut()
        if (signOutError) throw signOutError
        setAccessState('signed-out')
        setError('This account is not authorized to view submissions.')
      }
    } catch (openError) {
      setAccessState('error')
      setError(messageFor(openError, 'Could not verify owner access.'))
    }
  }

  async function closeOwnerView() {
    if (accessState === 'unlocked' || accessState === 'change-password') {
      try {
        const { error: signOutError } = await getSupabaseClient().auth.signOut()
        if (signOutError) throw signOutError
      } catch (signOutError) {
        setError(messageFor(signOutError, 'Could not sign out.'))
        return
      }
    }

    setIsOpen(false)
    setAccessState('closed')
    setPassword('')
    setShowPassword(false)
    setNewPassword('')
    setNewPasswordConfirmation('')
    setShowNewPassword(false)
    setSubmissions([])
    setError('')
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setAccessState('signing-in')
    try {
      const { error: signInError } = await getSupabaseClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (signInError) throw signInError

      if (!(await isSubmissionAdmin())) {
        const { error: signOutError } = await getSupabaseClient().auth.signOut()
        if (signOutError) throw signOutError
        setAccessState('signed-out')
        setError('This account is not authorized to view submissions.')
        return
      }

      setPassword('')
      setAccessState('unlocked')
    } catch (signInError) {
      setAccessState('signed-out')
      setError(messageFor(signInError, 'Could not sign in. Check your connection and try again.'))
    }
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (newPassword.length < 10) {
      setError('Choose a password with at least 10 characters.')
      return
    }
    if (newPassword !== newPasswordConfirmation) {
      setError('The new passwords do not match.')
      return
    }

    setAccessState('updating-password')
    try {
      const { error: updateError } = await getSupabaseClient().auth.updateUser({ password: newPassword })
      if (updateError) throw updateError
      setNewPassword('')
      setNewPasswordConfirmation('')
      setAccessState('unlocked')
    } catch (updateError) {
      setAccessState('change-password')
      setError(messageFor(updateError, 'Could not update your password.'))
    }
  }

  return (
    <article className="aside-card owner-access-card">
      <span className="aside-icon"><Icon name="shield" size={21} /></span>
      <h3>Private submissions</h3>
      <p>Student submissions are stored centrally. Only your authorized owner account can view them.</p>
      <button
        aria-controls="owner-submissions-panel"
        aria-expanded={isOpen}
        className="button button-primary owner-toggle"
        disabled={accessState === 'checking' || accessState === 'signing-in' || accessState === 'updating-password'}
        onClick={() => {
          if (isOpen) void closeOwnerView()
          else void openOwnerView()
        }}
        type="button"
      >
        <Icon name={isOpen ? 'x' : 'lock'} size={16} />
        {isOpen ? 'Close owner view' : 'Open owner view'}
      </button>

      {isOpen && (
        <section aria-labelledby="owner-panel-title" className="owner-panel" id="owner-submissions-panel">
          <div className="owner-panel-heading">
            <h4 id="owner-panel-title">
              {accessState === 'unlocked'
                ? 'Submitted records'
                : accessState === 'change-password' ? 'Change password' : 'Owner sign in'}
            </h4>
            {accessState === 'unlocked' && (
              <div className="owner-panel-actions">
                <button
                  className="text-button"
                  onClick={() => {
                    setError('')
                    setAccessState('change-password')
                  }}
                  type="button"
                >
                  Change password
                </button>
                <button className="text-button owner-lock" onClick={() => void closeOwnerView()} type="button">
                  <Icon name="unlock" size={15} /> Sign out
                </button>
              </div>
            )}
            {accessState === 'change-password' && (
              <button
                className="text-button"
                onClick={() => {
                  setError('')
                  setNewPassword('')
                  setNewPasswordConfirmation('')
                  setAccessState('unlocked')
                }}
                type="button"
              >
                Cancel
              </button>
            )}
          </div>

          {(accessState === 'checking' || accessState === 'signing-in' || accessState === 'updating-password') && (
            <p className="owner-feedback" role="status">
              {accessState === 'checking'
                ? 'Checking owner access…'
                : accessState === 'signing-in' ? 'Signing in…' : 'Updating password…'}
            </p>
          )}
          {accessState === 'error' && <p className="owner-feedback" role="alert">{error}</p>}

          {accessState === 'signed-out' && (
            <>
              <p className="owner-help">Sign in with the owner account created in your Supabase project.</p>
              <form aria-labelledby="owner-panel-title" className="owner-access-form" onSubmit={handleSignIn}>
                <div className="owner-field">
                  <label htmlFor="owner-email">Owner email</label>
                  <input
                    autoComplete="username"
                    className="text-input"
                    id="owner-email"
                    name="ownerEmail"
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    spellCheck={false}
                    type="email"
                    value={email}
                  />
                </div>
                <div className="owner-field">
                  <label htmlFor="owner-password">Owner password</label>
                  <input
                    autoComplete="current-password"
                    className="text-input"
                    id="owner-password"
                    name="ownerPassword"
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    enterKeyHint="done"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                  />
                  <button
                    aria-pressed={showPassword}
                    className="text-button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    type="button"
                  >
                    {showPassword ? 'Hide password' : 'Show password'}
                  </button>
                </div>
                {error && <p className="field-error" role="alert">{error}</p>}
                <button className="button button-primary owner-submit" type="submit">Sign in</button>
              </form>
              <p className="owner-security-note">
                Submissions and receipts are private to the owner account. Do not share the owner password with students.
              </p>
            </>
          )}

          {accessState === 'change-password' && (
            <>
              <p className="owner-help">Choose and confirm a new password for your owner account.</p>
              <form aria-labelledby="owner-panel-title" className="owner-access-form" noValidate onSubmit={handlePasswordChange}>
                <div className="owner-field">
                  <label htmlFor="owner-new-password">New password</label>
                  <input
                    autoComplete="new-password"
                    className="text-input"
                    id="owner-new-password"
                    minLength={10}
                    name="newPassword"
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                  />
                  <button
                    aria-pressed={showNewPassword}
                    className="text-button"
                    onClick={() => setShowNewPassword((shown) => !shown)}
                    type="button"
                  >
                    {showNewPassword ? 'Hide password' : 'Show password'}
                  </button>
                </div>
                <div className="owner-field">
                  <label htmlFor="owner-new-password-confirm">Confirm new password</label>
                  <input
                    autoComplete="new-password"
                    className="text-input"
                    id="owner-new-password-confirm"
                    minLength={10}
                    name="newPasswordConfirmation"
                    onChange={(event) => setNewPasswordConfirmation(event.target.value)}
                    required
                    type="password"
                    value={newPasswordConfirmation}
                  />
                </div>
                {error && <p className="field-error" role="alert">{error}</p>}
                <button className="button button-primary owner-submit" type="submit">Save new password</button>
              </form>
            </>
          )}

          {accessState === 'unlocked' && (
            <>
              <div className="owner-list-heading">
                <p>{submissions.length} {submissions.length === 1 ? 'submission' : 'submissions'}</p>
                <button
                  className="text-button"
                  onClick={() => {
                    setError('')
                    void getSubmissions()
                      .then(setSubmissions)
                      .catch((refreshError: unknown) => setError(messageFor(refreshError, 'Could not refresh submissions.')))
                  }}
                  type="button"
                >
                  Refresh
                </button>
              </div>
              {error && <p className="field-error" role="alert">{error}</p>}
              {submissions.length === 0 ? (
                <p className="owner-empty">No submissions have been received yet.</p>
              ) : (
                <ol className="owner-submission-list">
                  {submissions.map((submission) => (
                    <li className="owner-submission" key={submission.id}>
                      <div className="owner-submission-top">
                        <strong>{submission.fullName}</strong>
                        <time dateTime={submission.submittedAt}>
                          {new Date(submission.submittedAt).toLocaleString()}
                        </time>
                      </div>
                      <p>Registration: {submission.registrationNumber}</p>
                      <p>Reference: {submission.reference}</p>
                      <ReceiptDownload submission={submission} />
                    </li>
                  ))}
                </ol>
              )}
              <p className="owner-security-note">
                New submissions from other devices appear here automatically while you are signed in.
              </p>
            </>
          )}
        </section>
      )}
    </article>
  )
}
