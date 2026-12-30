import { splitOption } from '@/lib/product-lines'
import { shiftISO } from '@/lib/reminders/collection-days'
import { estimateDuration, MAX_REPURCHASE_DAYS } from './duration'

/** Se avisa una semana antes de que se acabe, para alcanzar a pedirlo y entregarlo. */
export const LEAD_DAYS = 7
/** Pasado este tiempo sin comprar ya no es una recompra: lo dejó o lo consiguió en otro lado. */
export const STALE_DAYS = 90
export const UPCOMING_DAYS = 30
export const SNOOZE_DAYS = 15
/** Compras tan seguidas son una sola: otro tono, un regalo o un olvido. */
const SAME_PURCHASE_DAYS = 14
/** Con menos compras, el intervalo puede ser casualidad. */
const PURCHASES_TO_LEARN = 3

export type Purchase = { clientId: string; productId: string; date: string; quantity: number }
export type RepurchaseProduct = { id: string; name: string; category: string | null; repurchaseDays: number | null }
export type Followup = { clientId: string; action: string; keys: string[]; hiddenUntil: string | null }

export type RepurchaseItem = {
  key: string
  productId: string
  /** Nombre del último que compró, con su tono. */
  name: string
  lastDate: string
  quantity: number
  runsOut: string
  /** De dónde sale la duración: la clienta, lo que escribió el negocio o el estimado. */
  basis: 'client' | 'product' | 'estimate'
  /** Días que dura una unidad. */
  days: number
}

export type ClientRepurchase = { clientId: string; items: RepurchaseItem[] }

const daysFrom = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

type Group = { start: string; end: string; quantity: number }

function groupPurchases(sorted: Purchase[]): Group[] {
  const groups: Group[] = []
  for (const { date, quantity } of sorted) {
    const last = groups.at(-1)
    if (last && daysFrom(last.start, date) <= SAME_PURCHASE_DAYS) {
      last.quantity += quantity
      last.end = date
    } else {
      groups.push({ start: date, end: date, quantity })
    }
  }
  return groups
}

/** Días por unidad entre la primera compra y la última. */
function learnedDays(groups: Group[]): number | null {
  if (groups.length < PURCHASES_TO_LEARN) return null
  const units = groups.slice(0, -1).reduce((sum, g) => sum + g.quantity, 0)
  const days = Math.round(daysFrom(groups[0].start, groups.at(-1)!.start) / units)
  return Math.min(Math.max(days, 1), MAX_REPURCHASE_DAYS)
}

function hiddenKeys(followups: Followup[], today: string): Set<string> {
  return new Set(
    followups
      .filter((f) => f.action !== 'snoozed' || (f.hiddenUntil !== null && f.hiddenUntil > today))
      .flatMap((f) => f.keys.map((key) => `${f.clientId}|${key}`)),
  )
}

/** Lo que se le está acabando a cada clienta hoy, y lo que se le acabará en los próximos días. */
export function planRepurchases(params: {
  purchases: Purchase[]
  products: RepurchaseProduct[]
  followups: Followup[]
  today: string
}): { due: ClientRepurchase[]; upcoming: ClientRepurchase[] } {
  const { purchases, products, followups, today } = params
  const productById = new Map(products.map((p) => [p.id, p]))
  const hidden = hiddenKeys(followups, today)

  // Cambiar de tono o de aroma sigue siendo recomprar el mismo producto.
  const lines = new Map<string, Purchase[]>()
  for (const purchase of purchases) {
    const product = productById.get(purchase.productId)
    if (!product || !(purchase.quantity > 0)) continue
    const line = `${purchase.clientId}|${splitOption(product.name)?.title ?? product.id}`
    lines.set(line, [...(lines.get(line) ?? []), purchase])
  }

  const due = new Map<string, RepurchaseItem[]>()
  const upcoming = new Map<string, RepurchaseItem[]>()
  for (const [line, all] of lines) {
    const sorted = all.sort((a, b) => a.date.localeCompare(b.date))
    const { clientId, productId } = sorted.at(-1)!
    const product = productById.get(productId)!
    if (product.repurchaseDays === 0) continue

    const groups = groupPurchases(sorted)
    const last = groups.at(-1)!
    const learned = learnedDays(groups)
    const days = learned ?? product.repurchaseDays ?? estimateDuration(product.name, product.category)
    if (!days) continue

    const runsOut = shiftISO(last.start, Math.round(days * last.quantity))
    const key = `${line.slice(clientId.length + 1)}@${last.start}`
    if (hidden.has(`${clientId}|${key}`) || daysFrom(runsOut, today) > STALE_DAYS) continue

    const wait = daysFrom(today, runsOut) - LEAD_DAYS
    if (wait > UPCOMING_DAYS) continue
    const target = wait <= 0 ? due : upcoming
    target.set(clientId, [
      ...(target.get(clientId) ?? []),
      {
        key,
        productId,
        name: product.name,
        lastDate: last.end,
        quantity: last.quantity,
        runsOut,
        basis: learned ? 'client' : product.repurchaseDays ? 'product' : 'estimate',
        days,
      },
    ])
  }

  const list = (map: Map<string, RepurchaseItem[]>) =>
    [...map]
      .map(([clientId, items]) => ({ clientId, items: items.sort((a, b) => a.runsOut.localeCompare(b.runsOut)) }))
      .sort((a, b) => a.items[0].runsOut.localeCompare(b.items[0].runsOut))
  return { due: list(due), upcoming: list(upcoming) }
}

export function repurchaseMessage(params: {
  clientName: string
  businessName: string
  items: Pick<RepurchaseItem, 'name'>[]
  /** Donde la clienta puede dejar de recibir estos avisos. */
  optOutUrl: string
}): string {
  const { clientName, businessName, items, optOutUrl } = params
  const greeting = `Hola, ${clientName.trim().split(/\s+/)[0]}. Te escribe ${businessName}.`
  const body =
    items.length === 1
      ? `Por la fecha de tu última compra, tu ${items[0].name} ya debe estar por acabarse. ¿Quieres que te aparte otra unidad?`
      : `Por la fecha de tu última compra, estos productos ya deben estar por acabarse:\n${items.map((i) => `• ${i.name}`).join('\n')}\n¿Cuáles te aparto?`
  return `${greeting}\n\n${body}\n\nSi no quieres estos avisos, cámbialo aquí: ${optOutUrl}`
}
