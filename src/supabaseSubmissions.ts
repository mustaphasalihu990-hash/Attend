import type { RealtimeChannel } from '@supabase/supabase-js'
import type { StudentSubmission } from './schemas/studentSubmission'
import { getSupabaseClient } from './supabaseClient'

const RECEIPT_BUCKET = 'student-receipts'
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024

export type StoredSubmission = {
  id: string
  reference: string
  fullName: string
  registrationNumber: string
  receiptPath: string
  receiptName: string
  submittedAt: string
}

function getReceiptExtension(file: File) {
  const extension = file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase()
  if (!['pdf', 'jpg', 'jpeg', 'png'].includes(extension)) {
    throw new Error('Choose a PDF, JPG, JPEG, or PNG receipt.')
  }
  if (file.size > MAX_RECEIPT_SIZE) {
    throw new Error('The receipt must be 5 MB or smaller.')
  }
  return extension
}

function getReceiptContentType(extension: string) {
  if (extension === 'pdf') return 'application/pdf'
  if (extension === 'png') return 'image/png'
  return 'image/jpeg'
}

export async function saveSubmission(
  submission: StudentSubmission & { id: string; reference: string },
) {
  const client = getSupabaseClient()
  const file = submission.receipt
  if (!file) throw new Error('Attach a receipt before submitting.')

  const extension = getReceiptExtension(file)
  const receiptPath = `${submission.id}/receipt.${extension}`
  const { error: uploadError } = await client.storage
    .from(RECEIPT_BUCKET)
    .upload(receiptPath, file, {
      contentType: getReceiptContentType(extension),
      upsert: false,
    })

  if (uploadError) throw new Error(`Receipt upload failed: ${uploadError.message}`)

  const { error: insertError } = await client.from('student_submissions').insert({
    id: submission.id,
    reference: submission.reference,
    full_name: submission.fullName,
    registration_number: submission.registrationNumber,
    receipt_path: receiptPath,
    receipt_name: file.name,
  })

  if (insertError) {
    const { error: cleanupError } = await client.storage.from(RECEIPT_BUCKET).remove([receiptPath])
    if (cleanupError) {
      throw new Error(`Submission failed: ${insertError.message}. Receipt cleanup also failed: ${cleanupError.message}`)
    }
    throw new Error(`Submission failed: ${insertError.message}`)
  }
}

export async function getSubmissions(): Promise<StoredSubmission[]> {
  const { data, error } = await getSupabaseClient()
    .from('student_submissions')
    .select('*')
    .order('submitted_at', { ascending: false })

  if (error) throw new Error(`Could not load submissions: ${error.message}`)

  return data.map((record) => ({
    id: record.id,
    reference: record.reference,
    fullName: record.full_name,
    registrationNumber: record.registration_number,
    receiptPath: record.receipt_path,
    receiptName: record.receipt_name,
    submittedAt: record.submitted_at,
  }))
}

export async function getReceiptDownloadUrl(submission: StoredSubmission) {
  const { data, error } = await getSupabaseClient()
    .storage
    .from(RECEIPT_BUCKET)
    .createSignedUrl(submission.receiptPath, 60, { download: submission.receiptName })

  if (error) throw new Error(`Could not create receipt download link: ${error.message}`)
  return data.signedUrl
}

export async function isSubmissionAdmin() {
  const { data, error } = await getSupabaseClient().rpc('is_submission_admin')
  if (error) throw new Error(`Could not verify owner access: ${error.message}`)
  return data
}

export function subscribeToSubmissions(onUpdate: () => void, onError: (message: string) => void) {
  const channel: RealtimeChannel = getSupabaseClient()
    .channel('owner-submissions')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'student_submissions' },
      onUpdate,
    )
    .subscribe((status, error) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onError(error?.message ?? 'The live submissions connection failed.')
      }
    })

  return () => {
    void getSupabaseClient().removeChannel(channel)
  }
}
