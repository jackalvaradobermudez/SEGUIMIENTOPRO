'use client'

import { useState } from 'react'
import type { Control } from 'react-hook-form'
import { ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { PRODUCT_LIST_WIDTH, ProductSearchList } from '@/components/products/product-search-list'
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form'
import { formatCurrency } from '@/lib/utils'
import type { SaleFormData } from '@/lib/validations/sale'

export type ProductOption = {
  id: string
  name: string
  sku: string | null
  category: string | null
  default_price: number
  image_url: string | null
  track_stock: boolean
  stock: number | null
}

export function SaleItemRow({
  index,
  control,
  products,
  currency,
  quantity,
  unitPrice,
  onSelectProduct,
  onRemove,
  canRemove,
}: {
  index: number
  control: Control<SaleFormData>
  products: ProductOption[]
  currency: string
  quantity: number
  unitPrice: number
  onSelectProduct: (index: number, product: ProductOption) => void
  onRemove: () => void
  canRemove: boolean
}) {
  const [open, setOpen] = useState(false)
  const subtotal = (quantity || 0) * (unitPrice || 0)

  return (
    <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_84px_120px_100px_36px]">
      <FormField
        control={control}
        name={`items.${index}.description`}
        render={({ field }) => (
          <FormItem>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="w-full justify-between font-normal"
                  />
                }
              >
                <span className="truncate">{field.value || 'Selecciona un producto...'}</span>
                <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
              </PopoverTrigger>
              <PopoverContent align="start" className={PRODUCT_LIST_WIDTH}>
                <ProductSearchList
                  products={products}
                  currency={currency}
                  emptyText="No hay productos con ese nombre."
                  onSelect={(product) => {
                    onSelectProduct(index, product)
                    setOpen(false)
                  }}
                />
              </PopoverContent>
            </Popover>
            <FormControl>
              <input type="hidden" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`items.${index}.quantity`}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <Input type="number" min={1} step={1} inputMode="numeric" placeholder="Cant." aria-label="Cantidad" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`items.${index}.unit_price`}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <Input type="number" min={0} step="0.01" placeholder="Precio" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="flex h-9 items-center text-sm text-muted-foreground">
        {formatCurrency(subtotal, currency)}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onRemove}
        disabled={!canRemove}
        aria-label="Eliminar línea"
      >
        <X className="size-4" />
      </Button>
    </div>
  )
}
