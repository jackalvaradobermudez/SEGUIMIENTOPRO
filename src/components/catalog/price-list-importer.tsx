'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { FileUp, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { applyCatalogListAction } from '@/app/dashboard/settings/catalog/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatPoints } from '@/lib/points'
import { compareList, type ListCatalogRow } from '@/lib/price-list'
import { mergePages, type ListedProduct, type ParsedPage } from '@/lib/price-list-pdf'
import { readPricePdf } from '@/lib/read-price-pdf'
import { formatCurrency } from '@/lib/utils'

type Row = ListCatalogRow & { category: string | null }

const FIELD = 'h-9 w-full rounded-lg border border-slate-200 bg-white !px-2 !py-0 text-sm'
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Carga los PDF de la compañía, muestra qué cambiaría y lo aplica solo al aprobar. */
export function PriceListImporter({ catalog, currency }: { catalog: Row[]; currency: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [pages, setPages] = useState<ParsedPage[]>([])
  const [files, setFiles] = useState<string[]>([])
  const [reading, setReading] = useState('')
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [edits, setEdits] = useState<Record<string, { name?: string; category?: string }>>({})
  const [isComplete, setIsComplete] = useState(false)
  const [applying, startApplying] = useTransition()

  const list = useMemo(() => mergePages(pages), [pages])
  const { updates, added, back, left, same } = useMemo(
    () => compareList(catalog, list.products, [...list.unreadable, ...list.conflicts]),
    [catalog, list],
  )
  const categories = useMemo(
    () => [...new Set(catalog.map((r) => r.category).filter((c): c is string => !!c))].sort(),
    [catalog],
  )

  const kept = <T extends { sku: string | null }>(rows: T[]) => rows.filter((r) => !skipped.has(r.sku!))
  const leaving = isComplete ? kept(left) : []
  const total = kept(updates).length + kept(added).length + kept(back).length + leaving.length

  const withEdits = (p: ListedProduct) => ({ ...p, ...edits[p.sku] })
  const edit = (sku: string, change: { name?: string; category?: string }) =>
    setEdits((prev) => ({ ...prev, [sku]: { ...prev[sku], ...change } }))

  function toggle(sku: string) {
    setSkipped((prev) => {
      const next = new Set(prev)
      if (!next.delete(sku)) next.add(sku)
      return next
    })
  }

  async function handleFiles(chosen: File[]) {
    const problems: string[] = []
    for (const [index, file] of chosen.entries()) {
      setReading(`Leyendo ${index + 1} de ${chosen.length}…`)
      try {
        const read = await readPricePdf(file)
        if (read.every((p) => p.products.length + p.unreadable.length === 0)) {
          problems.push(file.name)
          continue
        }
        setPages((prev) => [...prev, ...read])
        setFiles((prev) => [...prev, file.name])
      } catch {
        problems.push(file.name)
      }
    }
    setReading('')
    if (problems.length > 0) toast.error(`Sin productos o no se pudo leer: ${problems.join(', ')}`, { duration: 10000 })
  }

  function handleApply() {
    startApplying(async () => {
      const result = await applyCatalogListAction({
        updates: kept(updates).map((u) => ({
          id: u.id,
          old_price: u.oldPrice,
          old_points: u.oldPoints,
          price: u.price,
          points: u.points,
        })),
        added: kept(added).map(withEdits).map(({ sku, name, category, price, points }) => ({ sku, name, category: category || null, price, points })),
        left: leaving.map((r) => r.id),
        back: kept(back).map((r) => r.id),
      })
      if ('error' in result) {
        toast.error(result.error)
        return
      }
      setPages([])
      setFiles([])
      toast.success('Lista aplicada. Cada negocio verá los precios nuevos en Productos.')
    })
  }

  const money = (value: number) => formatCurrency(value, currency)
  const pick = (sku: string, name: string) => (
    <Checkbox checked={!skipped.has(sku)} onCheckedChange={() => toggle(sku)} aria-label={`Incluir ${name}`} className="mt-0.5" />
  )

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <QuoteCard title="1. Carga los PDF">
        <p>
          Abre cada sección en la página de productos de Mary Kay, baja hasta el final y guárdala como PDF. Puedes elegir todos los
          archivos a la vez.
        </p>
        <input
          ref={input}
          type="file"
          accept="application/pdf"
          multiple
          className="hidden"
          id="price-list-files"
          onChange={(event) => {
            const chosen = [...(event.target.files ?? [])]
            event.target.value = ''
            void handleFiles(chosen)
          }}
        />
        <div className="flex flex-wrap items-center gap-3" aria-live="polite">
          <Button type="button" className="h-10 px-4" disabled={!!reading || applying} onClick={() => input.current?.click()}>
            {reading ? <Loader2 className="animate-spin" /> : <FileUp />}
            {reading || (files.length > 0 ? 'Agregar más PDF' : 'Elegir PDF')}
          </Button>
          {files.length > 0 && !reading && (
            <p>
              {count(list.products.length, 'producto', 'productos')} en {count(files.length, 'archivo', 'archivos')}.{' '}
              <button type="button" className="text-primary underline" onClick={() => { setPages([]); setFiles([]) }}>
                Empezar de nuevo
              </button>
            </p>
          )}
        </div>
        {list.unreadable.length > 0 && (
          <p className="rounded-xl bg-[var(--warning-soft)] p-3">Sin precio legible, no se tocan: SKU {list.unreadable.join(', ')}.</p>
        )}
        {list.conflicts.length > 0 && (
          <p className="rounded-xl bg-[var(--warning-soft)] p-3">
            Con precios distintos en dos archivos, no se tocan: SKU {list.conflicts.join(', ')}.
          </p>
        )}
      </QuoteCard>

      {files.length > 0 && !reading && (
        <>
          <QuoteCard title="2. Revisa los cambios" id="price-list-preview">
            <p>
              {count(same, 'producto sigue igual', 'productos siguen iguales')}. Quita la marca de lo que no quieras aplicar.
            </p>

            <Section title={count(updates.length, 'cambia de precio o de puntos', 'cambian de precio o de puntos')} hidden={updates.length === 0}>
              {updates.map((u) => (
                <li key={u.sku} className="flex gap-3 py-2.5">
                  {pick(u.sku, u.name)}
                  <div className="min-w-0 flex-1">
                    <p className="leading-tight">{u.name}</p>
                    {u.isBig && <p className="text-xs font-medium text-[var(--warning)]">Cambio grande: confírmalo en la lista</p>}
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-medium">{money(u.price)}</p>
                    {u.price !== u.oldPrice && <p className="text-xs text-[var(--text-secondary)]">antes {money(u.oldPrice)}</p>}
                    {u.points !== u.oldPoints && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        {formatPoints(u.points ?? 0)} puntos, antes {u.oldPoints == null ? 'sin datos' : formatPoints(u.oldPoints)}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </Section>

            <Section title={count(added.length, 'producto nuevo', 'productos nuevos')} hidden={added.length === 0}>
              {added.map(withEdits).map((p) => (
                <li key={p.sku} className="flex gap-3 py-2.5">
                  {pick(p.sku, p.name)}
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <input
                      value={p.name}
                      onChange={(e) => edit(p.sku, { name: e.target.value })}
                      aria-label={`Nombre del SKU ${p.sku}`}
                      className={FIELD}
                    />
                    <select
                      value={p.category ?? ''}
                      onChange={(e) => edit(p.sku, { category: e.target.value })}
                      aria-label={`Categoría de ${p.name}`}
                      className={FIELD}
                    >
                      <option value="">Sin categoría</option>
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-medium">{money(p.price)}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{p.points == null ? 'Sin puntos' : `${formatPoints(p.points)} puntos`}</p>
                    <p className="text-xs text-[var(--text-secondary)]">SKU {p.sku}</p>
                  </div>
                </li>
              ))}
            </Section>

            <Section title={count(back.length, 'vuelve a la lista', 'vuelven a la lista')} hidden={back.length === 0}>
              {back.map((r) => (
                <li key={r.id} className="flex gap-3 py-2.5">
                  {pick(r.sku!, r.name)}
                  <p className="leading-tight">{r.name}</p>
                </li>
              ))}
            </Section>

            {left.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
                <label className="flex cursor-pointer gap-3">
                  <Checkbox checked={isComplete} onCheckedChange={(checked) => setIsComplete(checked)} id="price-list-complete" className="mt-0.5" />
                  <span>
                    <span className="block font-medium">Cargué la lista completa</span>
                    <span className="text-[var(--text-secondary)]">
                      {count(left.length, 'producto que no aparece quedará', 'productos que no aparecen quedarán')} fuera de la lista
                      actual. No se borran: se puede vender lo que quede.
                    </span>
                  </span>
                </label>
                {isComplete && (
                  <ul className="flex max-h-80 flex-col divide-y divide-[var(--border)] overflow-y-auto">
                    {left.map((r) => (
                      <li key={r.id} className="flex gap-3 py-2.5">
                        {pick(r.sku!, r.name)}
                        <p className="leading-tight">{r.name}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </QuoteCard>

          <QuoteCard title="3. Aplica la lista">
            <p>
              Cambia el catálogo que ven todos los negocios. Los precios de sus productos no cambian hasta que cada uno los acepte.
            </p>
            <Button type="button" className="h-10 self-start px-4" id="price-list-apply" disabled={total === 0 || applying} onClick={handleApply}>
              {applying ? 'Aplicando…' : total === 0 ? 'No hay cambios por aplicar' : `Aplicar ${count(total, 'cambio', 'cambios')}`}
            </Button>
          </QuoteCard>
        </>
      )}
    </div>
  )
}

function Section({ title, hidden, children }: { title: string; hidden: boolean; children: React.ReactNode }) {
  if (hidden) return null
  return (
    <div className="border-t border-[var(--border)] pt-3">
      <h3 className="font-medium">{title}</h3>
      <ul className="flex max-h-96 flex-col divide-y divide-[var(--border)] overflow-y-auto">{children}</ul>
    </div>
  )
}
