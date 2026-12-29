'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { PackageCheck, Pencil, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { deleteOrderAction, receiveOrderAction, undoReceiptAction } from '@/app/dashboard/orders/actions'
import { Button } from '@/components/ui/button'
import type { OrderStatus } from '@/lib/orders'

export function OrderActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [saving, startSaving] = useTransition()

  function run(action: (id: string) => Promise<{ error?: string } | undefined>, done: string) {
    startSaving(async () => {
      const result = await action(orderId)
      if (result?.error) toast.error(result.error)
      else toast.success(done)
    })
  }

  if (status === 'received') {
    return (
      <Button
        variant="outline"
        className="h-11 w-full"
        disabled={saving}
        id="undo-receipt"
        onClick={() => {
          if (!window.confirm('Se restarán sus unidades de tus existencias y sus puntos de la meta. ¿Continuar?')) return
          run(undoReceiptAction, 'El pedido quedó por recibir')
        }}
      >
        <Undo2 /> Deshacer para corregir
      </Button>
    )
  }

  return (
    <>
      <Button className="h-11 w-full" disabled={saving} id="receive-order" onClick={() => run(receiveOrderAction, 'Pedido recibido')}>
        <PackageCheck /> {saving ? 'Guardando...' : 'Marcar como recibido'}
      </Button>
      <Button variant="outline" className="h-11 w-full" nativeButton={false} render={<Link href={`/dashboard/orders/${orderId}/edit`} />} id="edit-order-link">
        <Pencil /> Editar
      </Button>
      <Button
        variant="ghost"
        className="h-11 w-full"
        disabled={saving}
        id="delete-order"
        onClick={() => {
          if (window.confirm('¿Eliminar este pedido? No se puede recuperar.')) run(deleteOrderAction, 'Pedido eliminado')
        }}
      >
        Eliminar pedido
      </Button>
    </>
  )
}
