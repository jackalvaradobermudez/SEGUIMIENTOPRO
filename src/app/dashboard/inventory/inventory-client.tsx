'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowDownCircle, ArrowUpCircle, Package, ClipboardList, Scale, ScanBarcode } from 'lucide-react'
import { registerInventoryMovementAction, reconcileStockAction } from './actions'
import { formatDate } from '@/lib/utils'
import type { InventoryProduct, MovementRow } from './page'

const REASONS: Record<string, string> = {
  compra: 'Compra',
  venta: 'Venta',
  pedido: 'Pedido',
  muestra: 'Muestra',
  regalo: 'Regalo',
  uso_personal: 'Uso personal',
  perdida: 'Pérdida',
  ajuste: 'Ajuste',
}

export default function InventoryClient({
  products,
  movements,
}: {
  products: InventoryProduct[]
  movements: MovementRow[]
}) {
  const router = useRouter()
  const [productId, setProductId] = useState('')
  const [type, setType] = useState<'entrada' | 'salida'>('entrada')
  const [reason, setReason] = useState('compra')
  const [quantity, setQuantity] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const [countProductId, setCountProductId] = useState('')
  const [counted, setCounted] = useState('')
  const [countSaving, setCountSaving] = useState(false)

  const countProduct = products.find((p) => p.id === countProductId)
  const countDiff = countProduct && counted !== '' ? Number(counted) - (countProduct.stock ?? 0) : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productId) {
      toast.error('Elige un producto.')
      return
    }
    if (!quantity || Number(quantity) <= 0) {
      toast.error('La cantidad debe ser mayor a 0.')
      return
    }
    setSaving(true)
    const result = await registerInventoryMovementAction({
      productId,
      type,
      reason,
      quantity,
      notes,
    })
    if (result?.error) {
      toast.error(result.error)
      setSaving(false)
      return
    }
    toast.success('Movimiento registrado')
    setQuantity('')
    setNotes('')
    setSaving(false)
    router.refresh()
  }

  async function handleCount(e: React.FormEvent) {
    e.preventDefault()
    if (!countProductId) {
      toast.error('Elige un producto.')
      return
    }
    if (counted === '') {
      toast.error('Ingresa la cantidad contada.')
      return
    }
    setCountSaving(true)
    const result = await reconcileStockAction(countProductId, counted)
    if (!result) {
      setCountSaving(false)
      return
    }
    if ('error' in result) {
      toast.error(result.error)
      setCountSaving(false)
      return
    }
    if ('info' in result) {
      toast.info(result.info)
      setCountSaving(false)
      return
    }
    toast.success(`Inventario ajustado: ${result.adjusted > 0 ? '+' : ''}${result.adjusted}`)
    setCounted('')
    setCountSaving(false)
    router.refresh()
  }

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventario</h1>
          <p className="page-subtitle">Registra entradas y salidas con su motivo</p>
        </div>
        <Link href="/dashboard/inventory/count" className="quick-link" id="camera-count">
          <ScanBarcode size={16} />
          Contar con la cámara
        </Link>
      </div>

      {/* Formulario */}
      <form onSubmit={handleSubmit} className="sp-card mb-8">
        <div className="sp-card-header flex flex-row items-center gap-2 !pb-3">
          <ClipboardList size={18} className="text-slate-400" />
          <h3 className="text-base font-bold text-[var(--text-primary)]">Registrar movimiento</h3>
        </div>
        <div className="sp-card-content !pt-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Producto</span>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[var(--brand-500)]"
              >
                <option value="">Elige un producto…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (stock {p.stock})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Tipo</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setType('entrada')}
                  className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors ${
                    type === 'entrada' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <ArrowDownCircle size={16} /> Entrada
                </button>
                <button
                  type="button"
                  onClick={() => setType('salida')}
                  className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors ${
                    type === 'salida' ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <ArrowUpCircle size={16} /> Salida
                </button>
              </div>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Motivo</span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[var(--brand-500)]"
              >
                {Object.entries(REASONS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Cantidad</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[var(--brand-500)]"
              />
            </label>
          </div>

          <label className="mt-4 flex flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">Nota (opcional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: pedido de diciembre"
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[var(--brand-500)]"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="quick-link mt-4 cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Guardando…' : 'Registrar movimiento'}
          </button>
        </div>
      </form>

      {/* Conteo físico */}
      <form onSubmit={handleCount} className="sp-card mb-8">
        <div className="sp-card-header flex flex-row items-center gap-2 !pb-3">
          <Scale size={18} className="text-slate-400" />
          <h3 className="text-base font-bold text-[var(--text-primary)]">Conteo físico</h3>
        </div>
        <div className="sp-card-content !pt-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Producto</span>
              <select
                value={countProductId}
                onChange={(e) => setCountProductId(e.target.value)}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[var(--brand-500)]"
              >
                <option value="">Elige un producto…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (stock {p.stock})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">Cantidad contada</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={counted}
                onChange={(e) => setCounted(e.target.value)}
                placeholder="0"
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[var(--brand-500)]"
              />
            </label>
          </div>

          {countDiff !== null && (
            <p
              className={`mt-3 text-sm font-semibold ${
                Math.abs(countDiff) < 0.0001
                  ? 'text-emerald-600'
                  : countDiff > 0
                    ? 'text-orange-600'
                    : 'text-red-600'
              }`}
            >
              {Math.abs(countDiff) < 0.0001
                ? 'El conteo coincide con el stock registrado.'
                : `Diferencia: ${countDiff > 0 ? '+' : ''}${countDiff} (${countDiff > 0 ? 'sobra' : 'falta'})`}
            </p>
          )}

          <button
            type="submit"
            disabled={countSaving || countDiff === null || Math.abs(countDiff) < 0.0001}
            className="quick-link mt-4 cursor-pointer disabled:opacity-60"
          >
            {countSaving ? 'Ajustando…' : 'Ajustar inventario'}
          </button>
        </div>
      </form>

      {/* Historial */}
      <div className="section-header">
        <h2 className="section-title">Movimientos recientes</h2>
      </div>
      <div className="sp-card">
        <div className="sp-card-content !pt-6">
          {movements.length === 0 ? (
            <div className="empty-placeholder">
              <Package size={32} color="var(--text-subtle)" />
              <p>Aún no hay movimientos registrados.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        m.type === 'entrada' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'
                      }`}
                    >
                      {m.type === 'entrada' ? <ArrowDownCircle size={12} /> : <ArrowUpCircle size={12} />}
                      {m.type === 'entrada' ? 'Entrada' : 'Salida'}
                    </span>
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">{m.product_name}</span>
                    <span className="text-xs text-[var(--text-secondary)]">{REASONS[m.reason] ?? m.reason}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {m.type === 'entrada' ? '+' : '−'}
                      {m.quantity}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">{formatDate(m.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
