import type { Metadata } from 'next'
import { isPlatformAdmin } from '@/lib/supabase/is-platform-admin'
import { createClient } from '@/lib/supabase/server'
import CatalogClient from './catalog-client'

export const metadata: Metadata = { title: 'Catálogo — SeguimientoPro' }

export default async function CatalogPage() {
  return <CatalogClient canUpdateList={await isPlatformAdmin(await createClient())} />
}
