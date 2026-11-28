import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import EntryForm from '@/components/worksheets/entry-form'

export default async function AddMarksPage() {
  const supabase = createClient(await cookies())

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  return <EntryForm />
}