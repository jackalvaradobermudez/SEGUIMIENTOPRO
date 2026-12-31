type ProductRow = { name: string; sku?: string | null; lot?: string | null }
type ClientRow = { name: string; phone?: string | null; email?: string | null; id_number?: string | null }

/** Sin tildes, mayúsculas ni espacios de más. */
export const text = (value?: string | null) =>
  (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const code = (value?: string | null) => text(value).replace(/[^a-z0-9]/g, '')
/** Sin el indicativo del país: +57 300 123 4567 y 3001234567 son el mismo número. */
export const phone = (value?: string | null) => (value ?? '').replace(/\D/g, '').slice(-10)

const productKey = (p: ProductRow) => ({ name: text(p.name), sku: code(p.sku), lot: text(p.lot) })
const clientKey = (c: ClientRow) => ({ name: text(c.name), phone: phone(c.phone), email: text(c.email), idNumber: code(c.id_number) })

/** Mismo SKU, o mismo nombre si alguno no tiene SKU. Dos lotes distintos son productos distintos. */
function sameProduct(a: ReturnType<typeof productKey>, b: ReturnType<typeof productKey>) {
  if (a.lot && b.lot && a.lot !== b.lot) return false
  return a.sku && b.sku ? a.sku === b.sku : a.name === b.name
}

/** Cliente que ya existe con ese celular o, si no se escribió otro distinto, con ese nombre. */
export function findSameClient<T extends ClientRow>(row: ClientRow, existing: T[]): T | undefined {
  const key = clientKey(row)
  return (
    (key.phone.length >= 7 ? existing.find((client) => phone(client.phone) === key.phone) : undefined) ??
    existing.find((client) => sameClient(key, clientKey(client)))
  )
}

/** Mismo nombre, sin un documento, un teléfono o un correo que los distinga. */
function sameClient(a: ReturnType<typeof clientKey>, b: ReturnType<typeof clientKey>) {
  if (a.name !== b.name) return false
  if (a.idNumber && b.idNumber) return a.idNumber === b.idNumber
  const comparePhone = a.phone !== '' && b.phone !== ''
  const compareEmail = a.email !== '' && b.email !== ''
  if (!comparePhone && !compareEmail) return true
  return (comparePhone && a.phone === b.phone) || (compareEmail && a.email === b.email)
}

/** Separa lo nuevo de lo que ya existe o se repite dentro del mismo archivo. */
function split<R, T extends R, K>(rows: T[], existing: R[], toKey: (row: R) => K, isSame: (a: K, b: K) => boolean) {
  const known = existing.map(toKey)
  const fresh: T[] = []
  const repeated: T[] = []
  for (const row of rows) {
    const key = toKey(row)
    if (known.some((other) => isSame(key, other))) {
      repeated.push(row)
    } else {
      fresh.push(row)
      known.push(key)
    }
  }
  return { fresh, repeated }
}

export const splitProducts = <T extends ProductRow>(rows: T[], existing: ProductRow[]) => split(rows, existing, productKey, sameProduct)
export const splitClients = <T extends ClientRow>(rows: T[], existing: ClientRow[]) => split(rows, existing, clientKey, sameClient)
