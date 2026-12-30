import { Package } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Foto de un producto, completa y sin recortes. Solo se descarga cuando está por verse. */
export function ProductPhoto({ src, className, iconSize = 16 }: { src: string | null; className?: string; iconSize?: number }) {
  if (!src) {
    return (
      <span className={cn('flex shrink-0 items-center justify-center bg-slate-100 text-slate-300', className)}>
        <Package size={iconSize} aria-hidden />
      </span>
    )
  }
  return (
    // El nombre siempre está al lado, así que la foto no necesita texto alternativo.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async" className={cn('shrink-0 bg-white object-contain', className)} />
  )
}
