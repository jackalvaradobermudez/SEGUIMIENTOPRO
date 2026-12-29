import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import DocumentsClient from './documents-client'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Documentos — SeguimientoPro' }

export type DocumentRow = {
  id: string
  filename: string
  storage_path: string
  file_type: 'invoice' | 'inventory'
  created_at: string
}

export default async function DocumentsPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: documents } = await supabase
    .from('documents')
    .select('id, filename, storage_path, file_type, created_at')
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  return <DocumentsClient businessId={business.id} documents={(documents ?? []) as DocumentRow[]} />
}
