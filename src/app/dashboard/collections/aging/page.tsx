import type { Metadata } from 'next'
import { PartyPopper } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getBusinessTemplates } from '@/lib/whatsapp/get-message'
import { AgingSummary } from '@/components/collections/aging-summary'
import { AgingTable } from '@/components/collections/aging-table'
import { todayISO } from '@/lib/time'
import type { Database } from '@/types/database'

type AgingRow = Database['public']['Views']['v_aging_report']['Row']

export const metadata: Metadata = {
  title: 'Cobros por antigüedad — SeguimientoPro',
}

export default async function AgingReportPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: rows } = await supabase
    .from('v_aging_report')
    .select('*')
    .eq('business_id', business.id)
    .order('days_overdue', { ascending: false })

  const templates = await getBusinessTemplates()

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cobros por antigüedad</h1>
          <p className="page-subtitle">Hace cuánto se venció lo que te deben</p>
        </div>
      </div>

      {rows?.length ? (
        <>
          <AgingSummary rows={rows as AgingRow[]} currency={business.currency} />
          <AgingTable rows={rows as AgingRow[]} currency={business.currency} today={todayISO(business.timezone)} templates={templates} />
        </>
      ) : (
        <div className="empty-placeholder">
          <PartyPopper size={32} className="text-[var(--text-secondary)]" />
          <p>Nadie te debe. ¡Todo cobrado!</p>
        </div>
      )}
    </div>
  )
}
