import { z } from 'zod'

const MAX_RECEIPT_SIZE = 5 * 1024 * 1024
const ACCEPTED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png'])

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your full name.')
  .min(2, 'Enter a name with at least two characters.')

export const registrationNumberSchema = z
  .string()
  .trim()
  .min(1, 'Enter your registration number.')

export const receiptSchema = z.union([z.file(), z.null()]).superRefine((file, context) => {
  if (file === null) {
    context.addIssue({
      code: 'custom',
      message: 'Attach your attendance fee receipt.',
    })
    return
  }

  if (file.size > MAX_RECEIPT_SIZE) {
    context.addIssue({
      code: 'custom',
      message: 'The receipt must be 5 MB or smaller.',
    })
  }

  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    context.addIssue({
      code: 'custom',
      message: 'Choose a PDF, JPG, JPEG, or PNG file.',
    })
  }
})

export const studentSubmissionSchema = z.object({
  fullName: fullNameSchema,
  registrationNumber: registrationNumberSchema,
  receipt: receiptSchema,
})

export type StudentSubmission = z.infer<typeof studentSubmissionSchema>
export type SubmissionField = keyof StudentSubmission
export type SubmissionErrors = Partial<Record<SubmissionField, string>>
export const MAX_RECEIPT_SIZE_BYTES = MAX_RECEIPT_SIZE
