import type { CatalogItem } from '@/lib/catalog'
import { formatPoints } from '@/lib/points'

export function stockText({ productId, stock }: Pick<CatalogItem, 'productId' | 'stock'>) {
  if (!productId) return 'No lo tienes'
  if (stock == null) return 'Sin control de existencias'
  return stock > 0 ? `Tienes ${formatPoints(stock)}` : 'Agotado'
}

export function StockLabel({ item }: { item: CatalogItem }) {
  const color = (item.stock ?? 0) > 0 ? 'text-emerald-700' : item.stock != null ? 'text-amber-700' : 'text-[var(--text-secondary)]'
  return <span className={`text-xs font-medium ${color}`}>{stockText(item)}</span>
}
