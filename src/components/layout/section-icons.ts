import { BarChart3, CreditCard, House, Package, Settings, ShoppingBag, Users, type LucideIcon } from 'lucide-react'
import type { SectionKey } from '@/lib/navigation'

export const SECTION_ICONS: Record<SectionKey, LucideIcon> = {
  home: House,
  clients: Users,
  sales: ShoppingBag,
  collections: CreditCard,
  products: Package,
  business: BarChart3,
  settings: Settings,
}
