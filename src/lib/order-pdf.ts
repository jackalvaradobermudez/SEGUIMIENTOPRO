/** Lee el PDF del «Resumen de tu Orden» que entrega la página de Mary Kay Colombia. */

import { cleanName, toLines, type PdfText } from '@/lib/price-list-pdf'

export type PdfComponent = { sku: string; name: string; /** Unidades en total, no por set. */ quantity: number }

export type PdfOrderLine = {
  code: string
  name: string
  /** Precio a clientes, con IVA y antes del descuento. */
  price: number
  points: number
  quantity: number
  subtotal: number
  components: PdfComponent[]
}

export type PdfOrder = {
  number: string
  date: string
  discountPercent: number
  /** Lo que dice el resumen, para comparar con lo leído. null si no aparece. */
  points: number | null
  total: number | null
  shipping: number
  lines: PdfOrderLine[]
  /** Material de apoyo: no da puntos ni descuento y no entra al inventario. */
  sectionTwo: string[]
  /** Códigos que aparecen, pero con algo que no se pudo leer. */
  unreadable: string[]
}

/** Entre palabras hay unos 3 puntos; entre columnas, desde 7. */
const WORD_GAP = 5
const SAME_LINE = 3
/** El tono va debajo del nombre y corrido a la derecha, junto a su muestra de color. */
const TONE_INDENT = 12

/** «$ 1.921.956» → 1921956 */
function readAmount(text: string | undefined): number | null {
  const digits = /-?\$?\s*([\d.]+(?:,\d+)?)/.exec(text ?? '')?.[1]
  const value = Number(digits?.replace(/\./g, '').replace(',', '.'))
  return digits && Number.isFinite(value) ? value : null
}

const isCount = (text: string) => /^\d{1,4}$/.test(text)

function readComponents(rows: PdfText[]): PdfComponent[] {
  const components: PdfComponent[] = []
  let name: string[] = []
  let current: { sku: string; tone: string[] } | null = null
  let atQuantity = false
  for (const text of rows.map((r) => r.text.trim())) {
    const sku = /^SKU:\s*(\w+)/i.exec(text)?.[1]
    if (sku) current = { sku, tone: [] }
    else if (/^Cantidad$/i.test(text)) atQuantity = true
    else if (atQuantity && isCount(text)) {
      atQuantity = false
      // En un salto de página se repite la última cantidad.
      if (!current) continue
      components.push({ sku: current.sku, name: cleanName([...name, ...current.tone]), quantity: Number(text) })
      name = []
      current = null
    } else if (current) current.tone.push(text)
    else name.push(text)
  }
  return components
}

/** La orden, o null si el PDF no es un resumen de orden. */
export function parseOrderPdf(pages: PdfText[][]): PdfOrder | null {
  // Las páginas se ponen una debajo de otra: un set puede empezar en una y terminar en la siguiente.
  const rows: PdfText[] = []
  let offset = 0
  for (const page of pages) {
    const lines = toLines(page, WORD_GAP).filter((l) => !/^(Page|Página):?\s*\d+/i.test(l.text.trim()))
    rows.push(...lines.map((l) => ({ ...l, text: l.text.trim(), y: l.y + offset })))
    offset += Math.max(0, ...page.map((t) => t.y)) + 20
  }

  /** El valor que está a la derecha de su etiqueta. */
  const valueOf = (label: RegExp) => {
    const at = rows.find((r) => label.test(r.text))
    return at && rows.filter((r) => Math.abs(r.y - at.y) <= SAME_LINE && r.x > at.x).sort((a, b) => a.x - b.x)[0]?.text
  }

  const number = /^\d+$/.exec(valueOf(/^Número de la Orden/i) ?? '')?.[0]
  const date = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(valueOf(/^Fecha de la Orden/i) ?? '')
  const start = rows.findIndex((r) => /^Lista de productos/i.test(r.text))
  if (!number || !date || start < 0) return null

  const discount = rows.map((r) => /^([\d.,]+)\s*%\s*(?:de\s+)?Descuento/i.exec(r.text)?.[1]).find(Boolean)
  const order: PdfOrder = {
    number,
    date: `${date[3]}-${date[2]}-${date[1]}`,
    discountPercent: readAmount(discount) ?? 0,
    points: readAmount(valueOf(/^Puntos$/i)),
    total: readAmount(valueOf(/^Monto Total/i)),
    shipping: readAmount(valueOf(/^Proceso logístico/i)) ?? 0,
    lines: [],
    sectionTwo: [],
    unreadable: [],
  }

  const list = rows.slice(start + 1)
  const header = (label: RegExp) => list.find((r) => label.test(r.text))?.x
  const productX = header(/^Producto$/i)
  const priceX = header(/^Sección \d$/i)
  const quantityX = header(/^Cantidad$/i)
  const subtotalX = header(/^Subtotal$/i)
  if (productX === undefined || priceX === undefined || quantityX === undefined || subtotalX === undefined) return null
  const isLeft = (r: PdfText) => r.x < productX - 20

  let section = 1
  for (let i = 0; i < list.length; i++) {
    const row = list[i]
    if (/^Resumen de la Transacción/i.test(row.text)) break
    if (isLeft(row)) section = Number(/^Productos de Sección (\d)/i.exec(row.text)?.[1] ?? (/^Bonus/i.test(row.text) ? 1 : section))
    if (!isLeft(row) || !/^\d{6,10}$/.test(row.text)) continue

    // La ficha llega hasta el siguiente código, título o total. Un nombre no pasa a la columna de precios.
    const block: PdfText[] = []
    for (const next of list.slice(i + 1)) {
      const isTotal = next.x > productX + 40 && next.x < priceX - 5 && /^(Sección \d|Total Sección|[\d.,]+\s*%\s*(de )?Descuento)/i.test(next.text)
      if ((isLeft(next) && !/^Incluye/i.test(next.text)) || isTotal) break
      block.push(next)
    }
    const includes = block.find((r) => isLeft(r))
    const own = includes ? block.filter((r) => r.y < includes.y - SAME_LINE) : block
    const between = (from: number, to: number) => own.filter((r) => r.x >= from - 5 && r.x < to - 5)

    const names = between(productX, priceX)
    const tone = names.filter((r) => r.x > productX + TONE_INDENT).map((r) => r.text).join(' ')
    const name = cleanName([
      ...names.filter((r) => r.x <= productX + TONE_INDENT).map((r) => r.text),
      // «Coral Sky (Mate, Brillante)»: el acabado sobra y a veces viene partido.
      tone.replace(/\s*\(.*$/, ''),
    ])
    const price = readAmount(between(priceX, quantityX).find((r) => r.text.startsWith('$'))?.text)
    const points = readAmount(between(priceX, quantityX).map((r) => /^Puntos:\s*([\d.,]+)/i.exec(r.text)?.[1]).find(Boolean))
    const quantity = Number(between(quantityX, subtotalX).find((r) => isCount(r.text))?.text ?? 0)
    const subtotal = readAmount(own.find((r) => r.x >= subtotalX - 5 && r.text.startsWith('$'))?.text)

    if (section === 2) order.sectionTwo.push(name || row.text)
    else if (price === null || subtotal === null || quantity < 1) order.unreadable.push(row.text)
    else {
      const inside = includes ? block.filter((r) => r.y > includes.y + SAME_LINE) : []
      const components = readComponents(inside)
      const skus = new Set(inside.flatMap((r) => /^SKU:\s*(\w+)/i.exec(r.text)?.[1] ?? []))
      if (includes && (skus.size === 0 || skus.size !== components.length)) order.unreadable.push(row.text)
      order.lines.push({
        code: row.text,
        name,
        price,
        points: points ?? 0,
        quantity,
        subtotal,
        components,
      })
    }
  }
  return order.lines.length + order.unreadable.length > 0 ? order : null
}

const TOLERANCE = 5

/** Diferencias entre lo leído y los totales de la propia orden. Vacío si todo cuadra. */
export function checkOrder(order: PdfOrder): string[] {
  const problems: string[] = []
  const sum = (value: (line: PdfOrderLine) => number) => order.lines.reduce((total, line) => total + value(line), 0)
  const amount = (value: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(value)

  if (order.unreadable.length > 0) problems.push(`No se pudo leer completo: ${order.unreadable.join(', ')}.`)
  const wrong = order.lines.filter((l) => Math.abs(l.price * l.quantity - l.subtotal) > TOLERANCE)
  if (wrong.length > 0) problems.push(`El subtotal no coincide con la cantidad en: ${wrong.map((l) => l.code).join(', ')}.`)

  const points = sum((l) => l.points * l.quantity)
  if (order.points === null) problems.push('No se encontró el total de puntos de la orden.')
  else if (Math.abs(points - order.points) > 0.01) {
    problems.push(`Los productos leídos suman ${amount(points)} puntos y la orden dice ${amount(order.points)}.`)
  }

  const total = sum((l) => l.subtotal) * (1 - order.discountPercent / 100) + order.shipping
  if (order.total === null) problems.push('No se encontró el total de la orden.')
  else if (Math.abs(total - order.total) > TOLERANCE) {
    problems.push(
      `Los productos leídos suman $ ${amount(total)} y la orden dice $ ${amount(order.total)}. Puede ser un voucher o material de la sección 2.`,
    )
  }
  return problems
}
