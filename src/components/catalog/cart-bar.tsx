'use client'

import { useMemo, useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, ChevronUp, FileText, Package, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { addCatalogProductsAction } from '@/app/dashboard/catalog/actions'
import { ProductPhoto } from '@/components/products/product-photo'
import { Button } from '@/components/ui/button'
import { formatCartLines } from '@/lib/catalog-cart'
import { discountProgress } from '@/lib/monthly'
import { formatPoints, formatUnits } from '@/lib/points'
import { takeCart } from '@/lib/use-catalog-cart'
import { formatCurrency } from '@/lib/utils'
import { useCatalog } from './catalog-provider'
import { QuantityStepper } from './quantity-stepper'

const DESTINATIONS = [
  { href: '/dashboard/orders/new', label: 'Pedir', icon: Package },
  { href: '/dashboard/sales/new', label: 'Vender', icon: ShoppingBag },
  { href: '/dashboard/quotes/new', label: 'Cotizar', icon: FileText },
]

/** Lo elegido, su total y a dónde llevarlo. */
export function CartBar() {
  const { items, cart, businessId, currency, tiers, orderedThisMonth } = useCatalog()
  const [open, setOpen] = useState(false)
  const [working, startWorking] = useTransition()
  const router = useRouter()
  // En el catálogo, y no en el detalle, abajo están las secciones de la app.
  const aboveNav = usePathname() === '/dashboard/catalog'

  const chosen = useMemo(
    () => items.filter((item) => cart[item.id]).map((item) => ({ item, quantity: cart[item.id] })),
    [items, cart],
  )
  if (chosen.length === 0) return null

  const sum = (value: (line: (typeof chosen)[number]) => number) => chosen.reduce((total, line) => total + value(line), 0)
  const units = sum((l) => l.quantity)
  const amount = sum((l) => l.quantity * l.item.price)
  const points = sum((l) => l.quantity * (l.item.points ?? 0))
  const withoutPoints = chosen.filter((l) => l.item.points == null).length
  const discontinued = chosen.filter((l) => l.item.isCurrent === false).length
  const newOnes = chosen.filter((l) => !l.item.productId).map((l) => l.item.id)
  const { reached, next, missing } = discountProgress(tiers, orderedThisMonth + amount)

  /** Los que no están entre sus productos se agregan: un pedido o una venta solo usa productos propios. */
  async function addNewOnes() {
    if (newOnes.length === 0) return { added: 0, productIds: {} as Record<string, string> }
    const result = await addCatalogProductsAction(newOnes)
    if (result.error !== undefined) {
      toast.error(result.error)
      return null
    }
    return result
  }

  function goTo(href: string) {
    startWorking(async () => {
      const result = await addNewOnes()
      if (!result) return
      const lines = chosen.flatMap(({ item, quantity }) => {
        const productId = item.productId ?? result.productIds[item.id]
        return productId ? [{ productId, quantity }] : []
      })
      router.push(`${href}?items=${formatCartLines(lines)}`)
    })
  }

  function handleClear() {
    const restore = takeCart(businessId)
    setOpen(false)
    toast('Selección vacía', { action: { label: 'Deshacer', onClick: restore } })
  }

  function handleAddOnly() {
    startWorking(async () => {
      const result = await addNewOnes()
      if (result) toast.success(result.added === 1 ? '1 producto agregado' : `${result.added} productos agregados`)
    })
  }

  return (
    <>
      <div className="h-44" aria-hidden />
      {/* Fuera de la página: su animación y el recorte de .dashboard-main impiden fijar la barra desde dentro. */}
      <section
        aria-label="Tu selección"
        id="catalog-selection"
        className={`fixed ${aboveNav ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-3'} left-3 right-3 z-30 flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-white p-4 shadow-lg md:bottom-4 md:left-[calc(var(--sidebar-width)+3rem)] md:right-12`}
      >
        {open && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Tu selección</h2>
              <Button type="button" variant="ghost" size="sm" disabled={working} onClick={handleClear}>
                Vaciar
              </Button>
            </div>
            <ul className="flex max-h-[40vh] flex-col divide-y divide-[var(--border)] overflow-y-auto" id="catalog-selection-list">
              {chosen.map(({ item }) => (
                <li key={item.id} className="flex items-center gap-3 py-2">
                  <ProductPhoto src={item.photo} className="size-10 rounded-lg" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="leading-tight">{item.name}</p>
                    <p className="text-xs tabular-nums text-[var(--text-secondary)]">{formatCurrency(item.price, currency)}</p>
                  </div>
                  <QuantityStepper item={item} name={item.name} className="w-28 shrink-0" />
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 text-sm" aria-live="polite">
            <button
              type="button"
              aria-expanded={open}
              aria-controls="catalog-selection-list"
              aria-label={open ? 'Ocultar la selección' : 'Ver la selección'}
              onClick={() => setOpen(!open)}
              className="flex w-full items-center gap-2 text-left font-semibold tabular-nums"
            >
              <span className="min-w-0 flex-1 lg:flex-none">
                {formatCurrency(amount, currency)} · {formatUnits(units)}
                {points > 0 && ` · ${formatPoints(points)} puntos`}
              </span>
              <span className="flex shrink-0 items-center text-xs font-medium text-primary">
                {open ? 'Ocultar' : 'Ver'}
                {open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </span>
            </button>
            {tiers.length > 0 && (
              <p className="text-[var(--text-secondary)]" id="catalog-discount">
                {reached && `Si lo pides, alcanzas el ${reached.percent} %. `}
                {next && `Te faltan ${formatCurrency(missing, currency)} para el ${next.percent} %`}
                {next && orderedThisMonth > 0 && ', contando tus pedidos del mes'}
                {next && '.'}
              </p>
            )}
            {points > 0 && withoutPoints > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                {withoutPoints === 1 ? '1 producto no tiene' : `${withoutPoints} productos no tienen`} puntos registrados.
              </p>
            )}
            {discontinued > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                {discontinued === 1 ? '1 producto está' : `${discontinued} productos están`} fuera de la lista actual: puedes venderlo si lo
                tienes, pero quizá ya no puedas pedirlo.
              </p>
            )}
            {newOnes.length > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                {newOnes.length === 1 ? '1 se agregará' : `${newOnes.length} se agregarán`} a tus productos.{' '}
                <button type="button" className="text-primary underline" disabled={working} onClick={handleAddOnly} id="add-selected">
                  Solo agregarlos
                </button>
              </p>
            )}
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-2">
            {DESTINATIONS.map(({ href, label, icon: Icon }) => (
              <Button key={href} type="button" className="h-10 px-3" disabled={working} onClick={() => goTo(href)}>
                <Icon />
                {label}
              </Button>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
