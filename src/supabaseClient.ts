import { createClient, type SupabaseClient } from '@supabase/supabase-js'

type SubmissionRow = {
  id: string
  reference: string
  full_name: string
  registration_number: string
  receipt_path: string
  receipt_name: string
  submitted_at: string
}

type Database = {
  public: {
    Tables: {
      student_submissions: {
        Row: SubmissionRow
        Insert: Omit<SubmissionRow, 'submitted_at'> & { submitted_at?: string }
        Update: Partial<SubmissionRow>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      is_submission_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

let client: SupabaseClient<Database> | undefined

export function getSupabaseClient() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publicKey = (
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ?? import.meta.env.VITE_SUPABASE_ANON_KEY
  )?.trim()

  if (!url || !publicKey) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and either VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY.',
    )
  }

  if (!client) client = createClient<Database>(url, publicKey)
  return client
}
