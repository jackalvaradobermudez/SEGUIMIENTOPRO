/** Pasa una orden leída del PDF a las líneas de un pedido: qué producto es cada cosa y cuánto costó. */

import type { PdfOrder, PdfOrderLine } from '@/lib/order-pdf'
import { normalizeText } from '@/lib/product-search'

/** Un producto del negocio o una ficha del catálogo que todavía no tiene. */
export type ImportOption = {
  id: string
  productId: string | null
  catalogId: string | null
  name: string
  sku: string | null
  category: string | null
  default_price: number
  points: number | null
  image_url: string | null
  track_stock: boolean
  stock: number | null
  isActive: boolean
}

export type ImportRow = {
  sku: string
  name: string
  units: number
  /** Precio a clientes y puntos de todas las unidades; en un set, la parte que les toca. */
  price: number
  points: number
  fromSet: boolean
  /** Nombres de los sets de donde sale, si salió de alguno. */
  sets: string[]
  /** Precio a clientes por unidad cuando la oferta permite saberlo. */
  listPrice: number | null
}

export type Link = { kind: 'option'; optionId: string } | { kind: 'new'; price: number | null }

const bySku = (options: ImportOption[]) => new Map(options.filter((o) => o.sku).map((o) => [o.sku!, o]))

/** Un set de verdad: trae productos distintos. Una oferta de un solo producto siempre entra suelta. */
export const isSet = (line: PdfOrderLine) => line.components.length > 1

/** Los sets que el negocio ya guarda como set y de los que tiene existencias siguen así. */
export function defaultWholeSets(order: PdfOrder, options: ImportOption[]): Set<string> {
  const owned = bySku(options.filter((o) => o.productId))
  return new Set(order.lines.filter((l) => isSet(l) && Number(owned.get(l.code)?.stock ?? 0) > 0).map((l) => l.code))
}

/**
 * Reparte `total` según lo que vale cada parte. Si solo falta el valor de una, es lo que queda del
 * precio de lista del set; si faltan más, valen como el promedio de las conocidas.
 */
export function share(total: number, parts: { value: number | null; units: number }[], listTotal: number | null): number[] {
  const known = parts.filter((p) => p.value)
  const knownTotal = known.reduce((sum, p) => sum + p.value! * p.units, 0)
  const knownUnits = known.reduce((sum, p) => sum + p.units, 0)
  const missingUnits = parts.filter((p) => !p.value).reduce((sum, p) => sum + p.units, 0)
  const isOneMissing = parts.length - known.length === 1
  const rest = isOneMissing && listTotal ? (listTotal - knownTotal) / missingUnits : 0
  const guess = rest > 0 ? rest : knownUnits > 0 ? knownTotal / knownUnits : 1

  const weights = parts.map((p) => (p.value || guess) * p.units)
  const all = weights.reduce((sum, w) => sum + w, 0)
  return weights.map((w) => (total * w) / all)
}

/** Una fila por SKU: lo suelto y lo que viene en un set se suma. */
export function importRows(order: PdfOrder, wholeSets: ReadonlySet<string>, options: ImportOption[]): ImportRow[] {
  const known = bySku(options)
  const rows = new Map<string, ImportRow>()
  const add = (row: ImportRow) => {
    const seen = rows.get(row.sku)
    if (!seen) {
      rows.set(row.sku, row)
      return
    }
    seen.units += row.units
    seen.price += row.price
    seen.points += row.points
    seen.fromSet ||= row.fromSet
    seen.sets = [...new Set([...seen.sets, ...row.sets])]
    seen.listPrice ??= row.listPrice
  }

  for (const line of order.lines) {
    const { components } = line
    const points = line.points * line.quantity
    if (components.length === 0 || (isSet(line) && wholeSets.has(line.code))) {
      add({
        sku: line.code,
        name: line.name,
        units: line.quantity,
        price: line.subtotal,
        points,
        fromSet: false,
        sets: [],
        listPrice: components.length === 0 ? line.price : null,
      })
      continue
    }
    const set = known.get(line.code)
    const setPrice = set ? set.default_price * line.quantity : null
    const part = (value: (o: ImportOption) => number | null) =>
      components.map((c) => ({ value: known.has(c.sku) ? value(known.get(c.sku)!) : null, units: c.quantity }))
    const prices = share(line.subtotal, part((o) => o.default_price), setPrice)
    const shares = share(points, part((o) => o.points), set?.points ? set.points * line.quantity : null)
    components.forEach((c, i) =>
      add({
        sku: c.sku,
        name: c.name,
        units: c.quantity,
        price: prices[i],
        points: shares[i],
        fromSet: true,
        sets: [line.name],
        listPrice: components.length === 1 && setPrice ? Math.round(setPrice / c.quantity) : null,
      }),
    )
  }
  return [...rows.values()]
}

const GENERIC = new Set(['de', 'del', 'para', 'con', 'el', 'la', 'los', 'las', 'y', 'en', 'mary', 'kay'])
const nameWords = (name: string) => new Set(normalizeText(name).split(' ').filter((w) => w && !GENERIC.has(w)))

/** Qué tanto se parecen dos nombres, de 0 a 1. */
export function similarity(a: string, b: string): number {
  const [first, second] = [nameWords(a), nameWords(b)]
  const shared = [...first].filter((w) => second.has(w)).length
  return first.size + second.size === 0 ? 0 : (2 * shared) / (first.size + second.size)
}

export type Match = {
  option: ImportOption
  /** `sku`: es ese. `name`: no tiene SKU y se llama casi igual. `maybe`: se parece, pero tiene otro SKU. */
  by: 'sku' | 'name' | 'maybe'
}

export function matchRow(row: Pick<ImportRow, 'sku' | 'name'>, options: ImportOption[]): Match | null {
  const same = options.filter((o) => o.sku === row.sku)
  const exact = same.find((o) => o.productId) ?? same[0]
  if (exact) return { option: exact, by: 'sku' }

  // Con el mismo parecido, primero lo que ya es del negocio.
  const best = (list: ImportOption[], minimum: number) =>
    list
      .map((option) => ({ option, score: similarity(row.name, option.name) + (option.productId ? 0.01 : 0) }))
      .filter(({ score }) => score >= minimum)
      .sort((a, b) => b.score - a.score)[0]?.option
  const named = best(options.filter((o) => !o.sku), 0.75)
  if (named) return { option: named, by: 'name' }
  const maybe = best(options.filter((o) => o.sku), 0.75)
  return maybe ? { option: maybe, by: 'maybe' } : null
}

type Group = { units: number; price: number; points: number; fromSet: boolean }

/**
 * Valor por unidad de cada grupo, en pasos de `step`, para que multiplicado por las unidades dé el
 * total exacto. Lo que sobra al redondear lo absorbe un producto que venía en un set.
 */
export function unitValues(groups: Group[], field: 'price' | 'points', step: number): { values: number[]; isExact: boolean } {
  const scaled = groups.map((g) => (g.fromSet ? Math.round(g[field] / g.units / step) : g[field] / g.units / step))
  const flexible = groups.flatMap((g, i) => (g.fromSet ? [i] : []))
  const target = Math.round(flexible.reduce((sum, i) => sum + groups[i][field] / step, 0))
  const rest = target - flexible.reduce((sum, i) => sum + scaled[i] * groups[i].units, 0)

  const absorb = (): boolean => {
    if (rest === 0) return true
    for (let k = 0; k <= 20; k++) {
      for (const sign of [1, -1]) {
        for (const a of flexible) {
          const left = rest - sign * k * groups[a].units
          const b = flexible.find((i) => (k === 0 || i !== a) && left % groups[i].units === 0 && scaled[i] + left / groups[i].units >= 0)
          if (b === undefined || scaled[a] + sign * k < 0) continue
          scaled[a] += sign * k
          scaled[b] += left / groups[b].units
          return true
        }
      }
    }
    return false
  }
  const isExact = absorb()
  return { values: scaled.map((v) => Math.round(v * step * 100) / 100), isExact }
}

export type ImportItem = {
  product_id: string | null
  new_product: {
    catalog_product_id: string | null
    name: string
    sku: string | null
    category: string | null
    price: number
    points: number | null
  } | null
  link_sku: string | null
  track_stock: boolean
  quantity: number
  unit_price: number
  unit_points: number
  from_set: boolean
}

export type ResolvedRow = { row: ImportRow; arrived: number; link: Link }

/** Las líneas que se guardan. Dos filas que son el mismo producto quedan en una. */
export function buildItems(rows: ResolvedRow[], options: ImportOption[], trackStock: boolean): ImportItem[] {
  const byId = new Map(options.map((o) => [o.id, o]))
  const groups = new Map<string, Group & { arrived: number; rows: ResolvedRow[] }>()
  for (const resolved of rows) {
    const { row, arrived, link } = resolved
    if (arrived < 1) continue
    const key = link.kind === 'option' ? link.optionId : `new:${row.sku}`
    const group = groups.get(key) ?? { units: 0, price: 0, points: 0, fromSet: false, arrived: 0, rows: [] }
    group.units += row.units
    group.price += row.price
    group.points += row.points
    group.fromSet ||= row.fromSet || group.rows.length > 0
    group.arrived += arrived
    group.rows.push(resolved)
    groups.set(key, group)
  }

  const list = [...groups.values()]
  const pesos = unitValues(list, 'price', 1)
  const prices = pesos.isExact ? pesos.values : unitValues(list, 'price', 0.01).values
  const points = unitValues(list, 'points', 0.01).values

  return list.map((group, i) => {
    const { row, link } = group.rows[0]
    const option = link.kind === 'option' ? byId.get(link.optionId) : undefined
    const isNew = !option?.productId
    return {
      product_id: option?.productId ?? null,
      new_product: isNew
        ? {
            catalog_product_id: option?.catalogId ?? null,
            name: option?.name ?? row.name,
            sku: option?.sku ?? row.sku,
            category: option?.category ?? null,
            price: option?.default_price ?? (link.kind === 'new' ? (link.price ?? 0) : 0),
            points: option?.points ?? null,
          }
        : null,
      // La próxima orden lo reconoce sola.
      link_sku: option?.productId && !option.sku ? row.sku : null,
      track_stock: trackStock,
      quantity: group.arrived,
      unit_price: prices[i],
      unit_points: points[i],
      from_set: group.fromSet,
    }
  })
}

const MAX_NOTES = 500

/** Deja escrito de qué orden salió y qué faltó, para poder reclamarlo. */
export function importNotes(order: PdfOrder, rows: Pick<ResolvedRow, 'row' | 'arrived'>[]): string {
  const missing = rows.filter(({ row, arrived }) => arrived < row.units)
  const lines = [`Orden Mary Kay ${order.number}`]
  if (missing.length > 0) lines.push('No llegó:', ...missing.map(({ row, arrived }) => `${row.units - arrived} × ${row.name}`))
  const text = lines.join('\n')
  return text.length > MAX_NOTES ? `${text.slice(0, MAX_NOTES - 1)}…` : text
}
