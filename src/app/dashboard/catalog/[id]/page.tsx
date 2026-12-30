import type { Metadata } from 'next'
import { ProductDetail } from '@/components/catalog/product-detail'

export const metadata: Metadata = { title: 'Detalle del producto — SeguimientoPro' }

export default async function CatalogProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ProductDetail key={id} id={id} />
}
