'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FileUp, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { importOrderAction } from '@/app/dashboard/orders/actions'
import { ImportRowCard, type RowState } from '@/components/orders/import-row-card'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  buildItems,
  defaultWholeSets,
  importNotes,
  importRows,
  isSet,
  matchRow,
  type ImportOption,
  type ImportRow,
} from '@/lib/order-import'
import { checkOrder, parseOrderPdf, type PdfOrder } from '@/lib/order-pdf'
import { orderTotals } from '@/lib/orders'
import { formatPoints, formatUnits } from '@/lib/points'
import { formatQuoteNumber } from '@/lib/quotes'
import { readPdfTexts } from '@/lib/read-price-pdf'
import { createClient } from '@/lib/supabase/client'
import { uploadInvoice } from '@/lib/upload-invoice'
import { cn, formatCurrency, formatDate } from '@/lib/utils'

type SavedOrder = { id: string; number: number; date: string; companyNumber: string | null; total: number | null }

type Props = {
  newOrderId: string
  businessId: string
  currency: string
  options: ImportOption[]
  orders: SavedOrder[]
}

/** Lee la orden en el navegador, muestra qué entraría y lo guarda solo al confirmar. */
export function OrderImporter(props: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [loaded, setLoaded] = useState<{ order: PdfOrder; file: File } | null>(null)
  const [reading, setReading] = useState(false)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setReading(true)
    try {
      const order = parseOrderPdf(await readPdfTexts(file))
      if (order) setLoaded({ order, file })
      else toast.error('Este PDF no es una orden de Mary Kay. Guarda como PDF la página «Resumen de tu Orden».', { duration: 10000 })
    } catch {
      toast.error('No se pudo abrir el archivo. Revisa que sea un PDF sin contraseña.')
    }
    setReading(false)
  }

  return (
    <div className="flex flex-col gap-6">
      <QuoteCard title={loaded ? undefined : 'Elige el PDF de tu orden'} className="max-w-3xl">
        {loaded ? (
          <p>
            <span className="text-base font-semibold">Orden {loaded.order.number}</span>
            <span className="text-[var(--text-secondary)]"> · {formatDate(loaded.order.date)} · {loaded.file.name}</span>
          </p>
        ) : (
          <p>
            En la página de Mary Kay abre la orden y guárdala como PDF: es el «Resumen de tu Orden», con todos los productos. Aquí
            revisas lo que llegó antes de que sume a tu inventario.
          </p>
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf"
          className="hidden"
          id="order-pdf"
          aria-label="PDF de la orden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            void handleFile(file)
          }}
        />
        <Button
          type="button"
          variant={loaded ? 'outline' : 'default'}
          className="h-10 self-start px-4"
          disabled={reading}
          onClick={() => input.current?.click()}
        >
          {reading ? <Loader2 className="animate-spin" /> : <FileUp />}
          {reading ? 'Leyendo…' : loaded ? 'Elegir otro PDF' : 'Elegir PDF'}
        </Button>
      </QuoteCard>
      {loaded && <OrderReview key={`${loaded.order.number}-${loaded.file.lastModified}`} {...props} {...loaded} />}
    </div>
  )
}

function OrderReview({ order, file, newOrderId, businessId, currency, options, orders }: Props & { order: PdfOrder; file: File }) {
  const router = useRouter()
  const [wholeSets, setWholeSets] = useState(() => defaultWholeSets(order, options))
  const [states, setStates] = useState<Record<string, Partial<RowState>>>({})
  const [trackStock, setTrackStock] = useState(true)
  const [accepted, setAccepted] = useState(false)
  const [saving, startSaving] = useTransition()

  const problems = useMemo(() => checkOrder(order), [order])
  const rows = useMemo(() => importRows(order, wholeSets, options), [order, wholeSets, options])
  const matches = useMemo(() => new Map(rows.map((r) => [r.sku, matchRow(r, options)])), [rows, options])

  function stateOf(row: ImportRow): RowState {
    const match = matches.get(row.sku)
    const isFound = match?.by === 'sku' || match?.by === 'name'
    return {
      arrived: row.units,
      link: isFound ? { kind: 'option', optionId: match.option.id } : { kind: 'new', price: row.listPrice },
      isConfirmed: match?.by !== 'name',
      ...states[row.sku],
      // Al separar o juntar un set cambia cuánto se esperaba.
      ...((states[row.sku]?.arrived ?? 0) > row.units && { arrived: row.units }),
    }
  }

  const resolved = rows.map((row) => ({ row, ...stateOf(row) }))
  const arrived = resolved.filter((r) => r.arrived > 0)
  const unresolved = arrived.filter((r) => !r.isConfirmed || (r.link.kind === 'new' && !r.link.price))
  const items = buildItems(resolved, options, trackStock)
  const totals = orderTotals(items, order.discountPercent)
  const missingUnits = resolved.reduce((sum, r) => sum + r.row.units - r.arrived, 0)
  const newProducts = items.filter((i) => i.new_product).length
  const untracked = arrived.filter(({ link }) => {
    const option = link.kind === 'option' ? options.find((o) => o.id === link.optionId) : undefined
    return option?.productId && !option.track_stock
  }).length

  const repeated = orders.find((o) => o.companyNumber === order.number)
  const similar = orders.find(
    (o) => !o.companyNumber && o.date === order.date && o.total !== null && order.total !== null && Math.abs(o.total - order.total) < order.total * 0.02,
  )
  const sets = order.lines.filter(isSet)

  function save(received: boolean) {
    startSaving(async () => {
      const result = await importOrderAction(
        newOrderId,
        {
          company_number: order.number,
          order_date: order.date,
          discount_percent: order.discountPercent,
          notes: importNotes(order, resolved),
          items,
        },
        received,
      ).catch(() => ({ error: 'No se pudo confirmar. Revisa tu conexión y mira en Pedidos si quedó guardado.' }))
      if ('error' in result) {
        toast.error(result.error, { duration: 10000 })
        return
      }
      const invoiceError = await uploadInvoice(createClient(), businessId, newOrderId, file).catch(() => 'No se pudo adjuntar el PDF.')
      toast.success(received ? `Entraron ${formatUnits(totals.units)} a tu inventario` : 'Pedido guardado por recibir')
      if (invoiceError) toast.warning('El pedido quedó guardado, pero el PDF no se pudo adjuntar. Puedes adjuntarlo desde el pedido.')
      router.push(`/dashboard/orders/${newOrderId}`)
    })
  }

  if (repeated) {
    return (
      <QuoteCard title="Esta orden ya está cargada" className="max-w-3xl" id="repeated-order">
        <p>
          Es el{' '}
          <Link href={`/dashboard/orders/${repeated.id}`} className="text-primary underline">
            pedido {formatQuoteNumber(repeated.number)}
          </Link>
          . No se suma otra vez, para no duplicar tu inventario.
        </p>
      </QuoteCard>
    )
  }

  const money = (value: number) => formatCurrency(value, currency)
  const isBlocked = saving || items.length === 0 || unresolved.length > 0 || (problems.length > 0 && !accepted)

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-6">
        {similar && (
          <p className="rounded-xl bg-[var(--warning-soft)] p-4 text-sm" id="similar-order">
            Ya hay un pedido de esa fecha y casi por el mismo valor:{' '}
            <Link href={`/dashboard/orders/${similar.id}`} className="text-primary underline">
              pedido {formatQuoteNumber(similar.number)}
            </Link>
            . Si es este mismo, no lo cargues otra vez.
          </p>
        )}
        {problems.length > 0 && (
          <div className="flex flex-col gap-2 rounded-xl bg-[var(--warning-soft)] p-4 text-sm" id="order-problems">
            <p className="font-semibold">Lo leído no cuadra con la orden</p>
            {problems.map((problem) => (
              <p key={problem}>{problem}</p>
            ))}
            <label className="mt-1 flex items-start gap-2">
              <Checkbox checked={accepted} onCheckedChange={(value) => setAccepted(value === true)} className="mt-0.5" />
              Ya lo comparé con el PDF y quiero seguir
            </label>
          </div>
        )}

        {sets.length > 0 && (
          <QuoteCard title="¿Cómo entran los sets?" id="order-sets">
            <p className="text-[var(--text-secondary)]">
              Sueltos, cada producto suma a sus propias existencias. Elige completo solo si lo vas a vender como set cerrado.
            </p>
            {sets.map((set) => (
              <div key={set.code} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="min-w-0 flex-1 basis-52">
                  <span className="block font-medium">{set.name}</span>
                  <span className="text-[var(--text-secondary)]">
                    {set.quantity} {set.quantity === 1 ? 'set' : 'sets'} de {set.components.length} productos
                  </span>
                </p>
                <div role="group" aria-label={`Cómo entra ${set.name}`} className="flex rounded-lg bg-slate-100 p-1">
                  {[false, true].map((whole) => (
                    <button
                      key={String(whole)}
                      type="button"
                      aria-pressed={wholeSets.has(set.code) === whole}
                      onClick={() =>
                        setWholeSets((prev) => {
                          const next = new Set(prev)
                          if (whole) next.add(set.code)
                          else next.delete(set.code)
                          return next
                        })
                      }
                      className={cn(
                        'h-8 rounded-md px-3 font-medium text-[var(--text-secondary)]',
                        wholeSets.has(set.code) === whole && 'bg-white text-[var(--text-primary)] shadow-sm',
                      )}
                    >
                      {whole ? 'Set completo' : 'Productos sueltos'}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </QuoteCard>
        )}

        <QuoteCard title="Revisa lo que llegó" id="order-rows">
          <p className="text-[var(--text-secondary)]">Compara con la caja. Si algo llegó de menos, baja la cantidad; si llegó otro producto, cámbialo.</p>
          <ul className="divide-y divide-slate-100">
            {resolved.map(({ row, ...state }) => (
              <ImportRowCard
                key={row.sku}
                row={row}
                state={state}
                match={matches.get(row.sku) ?? null}
                options={options}
                currency={currency}
                onChange={(change) => setStates((prev) => ({ ...prev, [row.sku]: { ...prev[row.sku], ...change } }))}
              />
            ))}
          </ul>
        </QuoteCard>

        {order.sectionTwo.length > 0 && (
          <p className="text-sm text-[var(--text-secondary)]">
            De la sección 2, no entra al inventario: {order.sectionTwo.join(', ')}.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-6">
        <QuoteCard title="Lo que entra" id="import-summary">
          <SummaryRow label="Unidades" value={formatPoints(totals.units)} />
          {missingUnits > 0 && <SummaryRow label="No llegaron" value={formatPoints(missingUnits)} />}
          {newProducts > 0 && <SummaryRow label="Productos nuevos" value={formatPoints(newProducts)} />}
          <SummaryRow label="Puntos" value={formatPoints(Math.round(totals.points * 100) / 100)} />
          <SummaryRow label="Precio a clientes" value={money(totals.subtotal)} />
          <SummaryRow label={`Tu descuento (${formatPoints(order.discountPercent)} %)`} value={`−${money(totals.subtotal - totals.total)}`} />
          <div className="flex justify-between border-t border-[var(--border)] pt-3 text-base font-bold">
            <span>Total con IVA</span>
            <span className="tabular-nums">{money(totals.total)}</span>
          </div>
          {missingUnits > 0 && (
            <p className="text-xs text-[var(--text-secondary)]">
              Lo que no llegó no suma puntos ni costo y queda escrito en las notas. Cuando te lo repongan, regístralo como otro pedido.
            </p>
          )}
        </QuoteCard>

        {untracked > 0 && (
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={trackStock} onCheckedChange={(value) => setTrackStock(value === true)} className="mt-0.5" />
            <span>
              Llevar existencias de {untracked === 1 ? '1 producto que hoy no las lleva' : `${untracked} productos que hoy no las llevan`}.
              Empiezan con lo que llegó.
            </span>
          </label>
        )}

        <div className="flex flex-col gap-3">
          {unresolved.length > 0 && (
            <p className="rounded-xl bg-[var(--warning-soft)] p-3 text-sm" role="status" id="unresolved">
              Falta resolver {unresolved.length === 1 ? '1 producto' : `${unresolved.length} productos`}.{' '}
              <button
                type="button"
                className="font-medium text-primary underline"
                onClick={() => document.querySelector('[data-pending]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              >
                Ver
              </button>
            </p>
          )}
          <Button type="button" className="h-11 w-full" disabled={isBlocked} onClick={() => save(true)} id="import-received">
            {saving ? 'Guardando...' : `Sumar ${formatUnits(totals.units)} al inventario`}
          </Button>
          <Button type="button" variant="outline" className="h-11 w-full" disabled={isBlocked} onClick={() => save(false)} id="import-pending">
            Guardar, aún no llega
          </Button>
          <p className="text-xs text-[var(--text-secondary)]">
            También actualiza el costo de cada producto y adjunta el PDF al pedido. Si te equivocas, puedes deshacerlo desde el pedido.
          </p>
        </div>
      </div>
    </div>
  )
}
