export type SaleProfit = {
  total_amount: number | null
  paid_amount: number | null
  missing_cost_items: number | null
  fillable_cost_items: number | null
  is_estimated: boolean | null
  shipping_cost: number | null
  /** Productos más envío. */
  cost: number | null
  profit: number | null
  collected_profit: number | null
}

/** Suma la ganancia de varias ventas. Las que no tienen costo completo solo se cuentan. */
export function summarizeProfit(sales: SaleProfit[]) {
  const summary = {
    profit: 0,
    collected: 0,
    pending: 0,
    countedSales: 0,
    incompleteSales: 0,
    fillableSales: 0,
    isEstimated: false,
  }
  for (const sale of sales) {
    if (sale.profit == null || sale.collected_profit == null) {
      summary.incompleteSales++
      if ((sale.fillable_cost_items ?? 0) > 0) summary.fillableSales++
      continue
    }
    summary.countedSales++
    summary.profit += sale.profit
    summary.collected += sale.collected_profit
    summary.isEstimated ||= sale.is_estimated ?? false
  }
  summary.pending = summary.profit - summary.collected
  return summary
}

export type ProfitSummary = ReturnType<typeof summarizeProfit>

/** Margen sobre el precio. Un costo vacío o en $0 es desconocido, no 100 % de margen. */
export function marginPercent(price: number, cost: number | null): number | null {
  if (!cost || price <= 0) return null
  return Math.round(((price - cost) / price) * 100)
}

type Costed = { default_price: number; cost_price: number | null; points: number | null }

/** Le falta el costo y se puede estimar. Lo que da 0 puntos suele no tener descuento. */
export const canEstimateCost = ({ default_price, cost_price, points }: Costed) =>
  !Number(cost_price) && Number(default_price) > 0 && (points == null || Number(points) > 0)

/** El mismo cálculo que hace estimate_product_costs en la base de datos. */
export const estimatedCost = (price: number, percent: number) => Math.round(price * (100 - percent)) / 100
