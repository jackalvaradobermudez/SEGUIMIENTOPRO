import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ownPhotoPath, withPhoto } from './product-photo'

beforeAll(() => vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co'))

const base = 'https://x.supabase.co/storage/v1/object/public/product-photos'

describe('ownPhotoPath', () => {
  it('reconoce solo las fotos que subió el mismo negocio', () => {
    expect(ownPhotoPath(`${base}/n1/abc-1.webp`, 'n1')).toBe('n1/abc-1.webp')
    expect(ownPhotoPath(`${base}/n2/abc-1.webp`, 'n1')).toBeNull()
    expect(ownPhotoPath(`${base}/n1/../n2/abc.webp`, 'n1')).toBeNull()
    expect(ownPhotoPath('https://otro.com/abc.webp', 'n1')).toBeNull()
    expect(ownPhotoPath('/catalog/10160886.webp', 'n1')).toBeNull()
    expect(ownPhotoPath(null, 'n1')).toBeNull()
  })
})

describe('withPhoto', () => {
  it('prefiere la foto propia a la del catálogo', () => {
    expect(withPhoto({ image_url: 'a', catalog_products: { image_url: 'b' } })).toEqual({ image_url: 'a' })
    expect(withPhoto({ image_url: null, catalog_products: { image_url: 'b' } })).toEqual({ image_url: 'b' })
    expect(withPhoto({ image_url: null, catalog_products: null })).toEqual({ image_url: null })
  })
})
