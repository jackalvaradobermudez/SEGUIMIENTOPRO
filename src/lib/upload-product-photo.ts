import { PHOTO_BUCKET } from '@/lib/product-photo'
import { createClient } from '@/lib/supabase/client'

const MAX_SIDE = 1000

/** Reduce la foto en el navegador: una del celular pesa varios MB y aquí basta con unos 100 KB. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  // Las fotos con fondo transparente quedarían negras al pasar a JPG.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82))
  const webp = await toBlob('image/webp')
  // Safari no genera WebP: devuelve un PNG, mucho más pesado que un JPG.
  return webp?.type === 'image/webp' ? webp : await toBlob('image/jpeg')
}

/** Sube la foto y devuelve su dirección pública, o el motivo por el que no se pudo. */
export async function uploadProductPhoto(file: File, businessId: string): Promise<{ url: string } | { error: string }> {
  const blob = await shrink(file).catch(() => null)
  if (!blob) return { error: 'No pudimos abrir esa foto. Prueba con otra en JPG o PNG.' }

  const path = `${businessId}/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`
  const bucket = createClient().storage.from(PHOTO_BUCKET)
  const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) return { error: 'No se pudo subir la foto. Revisa tu conexión e intenta de nuevo.' }
  return { url: bucket.getPublicUrl(path).data.publicUrl }
}
