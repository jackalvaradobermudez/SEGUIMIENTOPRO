'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { productSchema, type ProductFormData } from '@/lib/validations/product'
import { createProductAction, updateProductAction } from '@/app/dashboard/products/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { PhotoField } from '@/components/products/photo-field'
import { uploadProductPhoto } from '@/lib/upload-product-photo'
import { estimateDuration } from '@/lib/repurchase/duration'
import { UNIT_OPTIONS } from '@/lib/constants'

type ProductFormProps = {
  businessId: string
  productId?: string
  defaultValues?: Partial<ProductFormData>
  showPoints?: boolean
  costIsEstimated?: boolean
  ownPhoto?: string | null
  catalogPhoto?: string | null
}

export function ProductForm({
  businessId,
  productId,
  defaultValues,
  showPoints = false,
  costIsEstimated = false,
  ownPhoto = null,
  catalogPhoto = null,
}: ProductFormProps) {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const isEditing = !!productId

  const form = useForm<ProductFormData>({
    // z.coerce fields make the resolver's input type diverge from ProductFormData; cast is safe at runtime.
    resolver: zodResolver(productSchema) as Resolver<ProductFormData>,
    defaultValues: {
      name: '',
      description: '',
      category: '',
      sku: '',
      default_price: 0,
      cost_price: undefined,
      points: undefined,
      repurchase_days: undefined,
      unit: 'unidad',
      lot: '',
      expiry_date: '',
      track_stock: false,
      stock: 0,
      stock_minimum: 0,
      ...defaultValues,
    },
  })

  // Lo que hay no se edita aquí: pisaría las ventas hechas mientras el formulario estaba abierto.
  const stockIsLive = isEditing && !!defaultValues?.track_stock
  const trackStock = useWatch({ control: form.control, name: 'track_stock' })

  const [name, category] = useWatch({ control: form.control, name: ['name', 'category'] })
  const estimatedDays = estimateDuration(name, category ?? null)

  async function onSubmit(values: ProductFormData) {
    setSubmitting(true)

    const formData = new FormData()
    formData.set('name', values.name)
    formData.set('description', values.description ?? '')
    formData.set('category', values.category ?? '')
    formData.set('sku', values.sku ?? '')
    formData.set('default_price', String(values.default_price))
    formData.set('cost_price', values.cost_price != null ? String(values.cost_price) : '')
    formData.set('points', values.points != null ? String(values.points) : '')
    formData.set('repurchase_days', values.repurchase_days != null ? String(values.repurchase_days) : '')
    formData.set('unit', values.unit)
    formData.set('lot', values.lot ?? '')
    formData.set('expiry_date', values.expiry_date ?? '')
    formData.set('track_stock', String(values.track_stock))
    formData.set('stock', String(values.stock))
    formData.set('stock_minimum', String(values.stock_minimum))

    if (photoFile) {
      const uploaded = await uploadProductPhoto(photoFile, businessId)
      if ('error' in uploaded) {
        toast.error(uploaded.error)
        setSubmitting(false)
        return
      }
      formData.set('image_url', uploaded.url)
    } else if (photoRemoved) {
      formData.set('image_url', '')
    }

    const result = isEditing
      ? await updateProductAction(productId!, formData)
      : await createProductAction(formData)

    if (result && 'error' in result) {
      toast.error(result.error)
      setSubmitting(false)
      return
    }

    toast.success(isEditing ? 'Producto actualizado' : 'Producto creado')
    router.push('/dashboard/products')
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" id="product-form">
        <PhotoField
          ownPhoto={ownPhoto}
          catalogPhoto={catalogPhoto}
          file={photoFile}
          removed={photoRemoved}
          onPick={(file) => {
            setPhotoFile(file)
            setPhotoRemoved(false)
          }}
          onRemove={() => {
            setPhotoFile(null)
            setPhotoRemoved(!!ownPhoto)
          }}
        />

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre *</FormLabel>
              <FormControl>
                <Input placeholder="Nombre del producto" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción</FormLabel>
              <FormControl>
                <Textarea placeholder="Descripción del producto" rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Categoría</FormLabel>
                <FormControl>
                  <Input placeholder="Ej: Labios" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="sku"
            render={({ field }) => (
              <FormItem>
                <FormLabel>SKU</FormLabel>
                <FormControl>
                  <Input placeholder="Código del producto" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="default_price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Precio de venta *</FormLabel>
                <FormControl>
                  <Input type="number" min={0} step="0.01" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="cost_price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Precio de costo</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Para calcular tu ganancia"
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
                {costIsEstimated && (
                  <p className="text-xs text-[var(--text-secondary)]">Es un estimado. Escribe el que pagaste si lo conoces.</p>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="unit"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Unidad</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecciona unidad" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {UNIT_OPTIONS.map((unit) => (
                      <SelectItem key={unit} value={unit}>
                        {unit}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="repurchase_days"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Días que dura una unidad</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  max={730}
                  className="sm:w-56"
                  placeholder={estimatedDays ? `Estimado: ${estimatedDays}` : 'Sin aviso'}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <p className="text-xs text-[var(--text-secondary)]">
                Sirve para avisarte cuándo ofrecerlo de nuevo.{' '}
                {estimatedDays ? 'Vacío usa el estimado; con 0 no se avisa.' : 'Vacío o con 0 no se avisa.'}
              </p>
              <FormMessage />
            </FormItem>
          )}
        />

        {showPoints && (
          <FormField
            control={form.control}
            name="points"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Puntos por unidad</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="sm:w-56"
                    placeholder="Déjalo vacío si no los conoces"
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="lot"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Lote</FormLabel>
                <FormControl>
                  <Input placeholder="Ej: Lote 2026-12" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="expiry_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Fecha de vencimiento</FormLabel>
                <FormControl>
                  <Input type="date" {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="track_stock"
          render={({ field }) => (
            <FormItem className="flex-row items-center gap-2">
              <FormControl>
                <Checkbox checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
              <FormLabel className="cursor-pointer">Controlar inventario</FormLabel>
            </FormItem>
          )}
        />

        {trackStock && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {stockIsLive ? (
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Stock actual</span>
                <Link href={`/dashboard/inventory/${productId}`} className="text-primary underline" id="edit-stock-link">
                  Ver o cambiar en Inventario
                </Link>
              </div>
            ) : (
              <FormField
                control={form.control}
                name="stock"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stock actual</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="stock_minimum"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stock mínimo</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        <Button type="submit" id="product-form-submit" disabled={submitting} size="lg" className="w-full sm:w-auto sm:self-start">
          {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </form>
    </Form>
  )
}
