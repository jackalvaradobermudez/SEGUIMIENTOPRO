'use client'

import { useState, type FormEvent } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { upsertGoalAction } from '@/app/dashboard/settings/actions'

interface QuickGoalModalProps {
  isOpen: boolean
  onClose: () => void
  currentSalesTarget: number
  currentCollectionTarget: number
  onSave: (sales: number, collection: number) => void
}

export function QuickGoalModal({
  isOpen,
  onClose,
  currentSalesTarget,
  currentCollectionTarget,
  onSave,
}: QuickGoalModalProps) {
  const [salesTarget, setSalesTarget] = useState(String(currentSalesTarget))
  const [collectionTarget, setCollectionTarget] = useState(String(currentCollectionTarget))
  const [submitting, setSubmitting] = useState(false)

  const monthName = new Date().toLocaleDateString('es-CO', { month: 'long' })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)

    const salesVal = parseFloat(salesTarget) || 0
    const collectionVal = parseFloat(collectionTarget) || 0

    const formData = new FormData()
    formData.set('sales_target', String(salesVal))
    formData.set('collection_target', String(collectionVal))

    const result = await upsertGoalAction(formData)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Metas guardadas')
      onSave(salesVal, collectionVal)
      onClose()
    }
    setSubmitting(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={(val) => { if (!val) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tus metas de {monthName}</DialogTitle>
          <DialogDescription>En Inicio verás cuánto te falta.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Quiero vender
            <Input type="number" min={0} step="0.01" inputMode="decimal" placeholder="0" value={salesTarget} onChange={(e) => setSalesTarget(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Quiero cobrar
            <Input
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              value={collectionTarget}
              onChange={(e) => setCollectionTarget(e.target.value)}
            />
          </label>
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Guardando…' : 'Guardar metas'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
