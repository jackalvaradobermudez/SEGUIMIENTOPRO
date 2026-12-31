import type { Draft } from '@/lib/form-draft'

/** Pestaña de borradores en la lista de ventas. */
export const DRAFTS_KEY = 'drafts'

export type DraftRow = {
  id: string
  draft: Draft
  clientName: string | null
  products: string[]
  units: number
  total: number
  editedAt: string
}
