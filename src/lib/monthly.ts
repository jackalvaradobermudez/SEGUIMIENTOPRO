export type DiscountTier = { percent: number; minAmount: number }

/** Montos del programa, con los que el negocio haya corregido. De menor a mayor. */
export function discountTiers(official: DiscountTier[], minimums: unknown): DiscountTier[] {
  const own = (minimums ?? {}) as Record<string, unknown>
  return official
    .map(({ percent, minAmount }) => ({ percent, minAmount: Number(own[percent]) || minAmount }))
    .sort((a, b) => a.minAmount - b.minAmount)
}

/** Descuento que alcanza un monto a precio de catálogo, y cuánto falta para el siguiente. */
export function discountProgress(tiers: DiscountTier[], amount: number) {
  const reached = tiers.filter((t) => t.minAmount <= amount).at(-1) ?? null
  const next = tiers.find((t) => t.minAmount > amount) ?? null
  const cost = (tier: DiscountTier | null, value: number) => (value * (100 - (tier?.percent ?? 0))) / 100
  return {
    reached,
    next,
    missing: next ? next.minAmount - amount : 0,
    /** Lo que costaría completar el siguiente, solo si sale igual o más barato que lo de ahora. */
    cheaperTotal: next && amount > 0 && cost(next, next.minAmount) <= cost(reached, amount) ? cost(next, next.minAmount) : null,
  }
}

export type MonthlyOrder = {
  id: string | null
  order_date: string | null
  subtotal: number | null
  discount_percent: number | null
}

/** Suma a precio de catálogo de los pedidos de cada mes (YYYY-MM): las órdenes del mes se acumulan. */
export function amountsByMonth(orders: MonthlyOrder[], excludeId?: string): Record<string, number> {
  const months: Record<string, number> = {}
  for (const { id, order_date, subtotal } of orders) {
    if (!order_date || id === excludeId) continue
    const month = order_date.slice(0, 7)
    months[month] = (months[month] ?? 0) + Number(subtotal)
  }
  return months
}

function previousMonth(month: string): string {
  const [year, number] = month.split('-').map(Number)
  return number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, '0')}`
}

/**
 * Meses seguidos con una orden que alcanza el primer descuento.
 * `declared` son los que ya llevaba antes de registrar sus pedidos aquí, contados hasta el mes de `until`.
 */
export function summarizeCircle(
  orders: MonthlyOrder[],
  firstTier: DiscountTier,
  declared: { months: number; until: string } | null,
  prizeMonths: number[],
  today: string,
) {
  const amounts = amountsByMonth(orders)
  // Si la compañía ya dio el descuento, ese mes cumplió aunque el monto exigido haya cambiado después.
  const discounted = new Set(
    orders.filter((o) => Number(o.discount_percent) >= firstTier.percent).map((o) => o.order_date?.slice(0, 7)),
  )
  const counts = (month: string) => (amounts[month] ?? 0) >= firstTier.minAmount || discounted.has(month)

  const current = today.slice(0, 7)
  const declaredMonth = declared?.until.slice(0, 7)
  const currentDone = declaredMonth === current || counts(current)

  let months = 0
  let month = current
  if (!currentDone) month = previousMonth(month)
  while (month === declaredMonth || counts(month)) {
    if (declared && month === declaredMonth) {
      months += declared.months
      break
    }
    months++
    month = previousMonth(month)
  }

  return { months, currentDone, nextPrize: prizeMonths.find((prize) => prize > months) ?? null }
}

/** Premios del mes: uno por cada `points` puntos. */
export function monthlyPrizes(monthPoints: number, points: number) {
  const won = Math.floor(monthPoints / points)
  return { won, missing: (won + 1) * points - monthPoints }
}
