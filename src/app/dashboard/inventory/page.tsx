import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import InventoryClient from './inventory-client'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Inventario — SeguimientoPro' }

export type InventoryProduct = {
  id: string
  name: string
  stock: number
}

export type MovementRow = {
  id: string
  type: string
  reason: string
  quantity: number
  notes: string | null
  created_at: string
  product_name: string
}

export default async function InventoryPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data: products }, { data: movements }] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, stock')
      .eq('business_id', business.id)
      .eq('track_stock', true)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('inventory_movements')
      .select('id, type, reason, quantity, notes, created_at, product_id')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .limit(60),
  ])

  const productName = new Map((products ?? []).map((p) => [p.id, p.name]))

  const movementRows: MovementRow[] = (movements ?? []).map((m) => ({
    id: m.id,
    type: m.type,
    reason: m.reason,
    quantity: m.quantity,
    notes: m.notes,
    created_at: m.created_at,
    product_name: productName.get(m.product_id) ?? 'Producto eliminado',
  }))

  return (
    <InventoryClient
      products={(products ?? []).map((p) => ({ id: p.id, name: p.name, stock: p.stock ?? 0 }))}
      movements={movementRows}
    />
  )
}
