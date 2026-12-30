export const PHOTO_BUCKET = 'product-photos'

const publicPrefix = (businessId: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${businessId}/`

/** Ruta dentro del bucket si la foto la subió este negocio; null si es de otro lado. */
export function ownPhotoPath(url: string | null, businessId: string) {
  const prefix = publicPrefix(businessId)
  const file = url?.startsWith(prefix) ? url.slice(prefix.length) : ''
  return /^[\w-]+\.(webp|jpg)$/.test(file) ? `${businessId}/${file}` : null
}

/** La foto propia del producto o, si no tiene, la de su ficha del catálogo. */
export function withPhoto<T extends { image_url: string | null; catalog_products: { image_url: string | null } | null }>({
  catalog_products,
  ...product
}: T) {
  return { ...product, image_url: product.image_url ?? catalog_products?.image_url ?? null }
}
