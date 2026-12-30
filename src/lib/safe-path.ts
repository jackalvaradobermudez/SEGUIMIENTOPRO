/** Ruta interna a la que se puede redirigir. Evita que un enlace lleve a otro sitio. */
export function safePath(path: string | null, fallback = '/dashboard') {
  return path && /^\/(?![/\\])/.test(path) && !/[\\\u0000-\u001f]/.test(path) ? path : fallback
}
