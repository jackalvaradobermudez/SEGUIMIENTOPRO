/** Lee los PDF que se guardan desde la página de productos de Mary Kay Colombia. */

/** Un trozo de texto y dónde está: `x` desde la izquierda y `y` desde arriba. */
export type PdfText = { text: string; x: number; y: number; width: number }

export type ListedProduct = {
  sku: string
  name: string
  category: string | null
  price: number
  points: number | null
}

export type ParsedPage = {
  products: ListedProduct[]
  /** SKU que aparecen, pero sin un precio que se pueda leer. */
  unreadable: string[]
}

// Sección de la página → categoría del catálogo.
const CATEGORIES: [RegExp, string][] = [
  [/maquillaje/i, 'Maquillaje'],
  [/cuidado de la piel/i, 'Cuidado de la Piel'],
  [/cuidado corporal/i, 'Cuidado del Cuerpo'],
  [/fragancias/i, 'Fragancias'],
]

const SAME_LINE = 3
const WORD_GAP = 24
/** Separación máxima entre dos renglones de una misma ficha. La foto deja más del doble. */
const LINE_GAP = 100
/** El nombre puede empezar a la izquierda del SKU, que deja espacio para la muestra del tono. */
const SWATCH = 80

/** Une las palabras de un mismo renglón y separa las columnas. */
export function toLines(texts: PdfText[], wordGap = WORD_GAP): PdfText[] {
  const rows: PdfText[][] = []
  for (const text of texts.filter((t) => t.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.at(-1)
    if (row && Math.abs(row[0].y - text.y) <= SAME_LINE) row.push(text)
    else rows.push([text])
  }
  return rows.flatMap((row) => {
    const lines: PdfText[] = []
    for (const { text, x, y, width } of row.sort((a, b) => a.x - b.x)) {
      const last = lines.at(-1)
      if (last && x - (last.x + last.width) < wordGap) {
        const space = x - (last.x + last.width) > 1 || /\s$/.test(last.text) || /^\s/.test(text) ? ' ' : ''
        last.text = `${last.text.trimEnd()}${space}${text.trimStart()}`
        last.width = x + width - last.x
      } else lines.push({ text, x, y, width })
    }
    return lines
  })
}

/** «$ 91.900 $ 73.500» trae el precio de lista y luego el de oferta: vale el primero. */
function readPrice(text: string): number | null {
  const match = /^\$\s*([\d.,]+)/.exec(text.trim())
  return match ? Number(match[1].replace(/[.,]/g, '')) || null : null
}

const isDetail = (text: string) => /^(\$|Puntos:|Cantidad|SKU:|Sin Stock|\d+$)/i.test(text.trim())

export function cleanName(lines: string[]): string {
  return lines
    .join(' ')
    // La página recorta los nombres largos con «…» y les suma avisos y ofertas.
    .replace(/¡(Edición Limitada|Nuevo)!|…/gi, ' ')
    .replace(/\d+\s*%(\s*OFF\b)?|\bOFF\b/g, ' ')
    .replace(/\s*®\s*/g, '® ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parsePricePage(texts: PdfText[]): ParsedPage {
  const lines = toLines(texts)
  const path = lines.find((l) => /Inicio\s*\/\s*Explorar/i.test(l.text))?.text ?? ''
  const category = CATEGORIES.find(([pattern]) => pattern.test(path))?.[1] ?? null

  const page: ParsedPage = { products: [], unreadable: [] }
  for (const line of lines) {
    const sku = /^SKU:\s*(\w+)/.exec(line.text.trim())?.[1]
    if (!sku) continue
    const column = lines.filter((l) => l.x > line.x - SWATCH && l.x < line.x + SWATCH)

    const priceLine = column.find((l) => l.y > line.y && l.y - line.y < 80 && l.text.trim().startsWith('$'))
    const price = priceLine ? readPrice(priceLine.text) : null
    if (!priceLine || !price) {
      page.unreadable.push(sku)
      continue
    }
    const pointsLine = column.find((l) => l.y > priceLine.y && l.y - priceLine.y < 40 && /^Puntos:/i.test(l.text.trim()))
    const points = /Puntos:\s*([\d.,]+)/i.exec(pointsLine?.text ?? '')?.[1]

    const name: string[] = []
    let y = line.y
    for (const above of column.filter((l) => l.y < line.y - SAME_LINE).reverse()) {
      if (y - above.y > LINE_GAP || isDetail(above.text)) break
      name.unshift(above.text.trim())
      y = above.y
    }

    page.products.push({
      sku,
      name: cleanName(name),
      category,
      price,
      points: points === undefined ? null : Number(points.replace(/\./g, '').replace(',', '.')),
    })
  }
  return page
}

/** Junta varias páginas. Un producto sale en más de una sección y se cuenta una vez. */
export function mergePages(pages: ParsedPage[]) {
  const products = new Map<string, ListedProduct>()
  const conflicts = new Set<string>()
  for (const product of pages.flatMap((p) => p.products)) {
    const seen = products.get(product.sku)
    if (!seen) {
      products.set(product.sku, { ...product })
      continue
    }
    if (seen.price !== product.price) conflicts.add(product.sku)
    seen.category ??= product.category
    seen.points ??= product.points
  }
  for (const sku of conflicts) products.delete(sku)
  return {
    products: [...products.values()],
    /** Con un precio distinto en cada archivo: no se sabe cuál vale. */
    conflicts: [...conflicts],
    unreadable: [...new Set(pages.flatMap((p) => p.unreadable))].filter((sku) => !products.has(sku) && !conflicts.has(sku)),
  }
}
