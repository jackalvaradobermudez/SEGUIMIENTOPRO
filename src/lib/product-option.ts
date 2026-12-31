/** Un producto tal como se elige en ventas y cotizaciones. */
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
