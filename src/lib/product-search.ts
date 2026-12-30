/** Búsqueda de productos: ignora tildes y orden, entiende sinónimos y perdona errores de escritura. */

export type SearchableProduct = { name: string; sku?: string | null; category?: string | null }

const STOPWORDS = new Set(['de', 'del', 'para', 'con', 'el', 'la', 'los', 'las', 'un', 'una', 'y', 'en', 'a'])

// Lo que se escribe → palabras completas que también valen. Los tonos de Mary Kay vienen en inglés.
const SYNONYMS: Partial<Record<string, string[]>> = {
  rimel: ['pestanina'],
  mascara: ['pestanina'],
  pestanina: ['lash'],
  pintalabios: ['labial'],
  lipstick: ['labial'],
  gloss: ['brillo'],
  colorete: ['rubor'],
  blush: ['rubor'],
  eyeliner: ['delineador'],
  foundation: ['base'],
  polvera: ['polvo'],
  ojera: ['corrector'],
  serum: ['suero'],
  sunscreen: ['solar', 'protectora', 'fps'],
  bloqueador: ['solar', 'protectora', 'fps'],
  perfume: ['fragancia', 'parfum', 'toilette', 'cologne'],
  colonia: ['fragancia', 'cologne', 'toilette'],
  fragancia: ['parfum', 'toilette', 'cologne'],
  hombre: ['mkmen', 'men', 'him', 'gentleman'],
  caballero: ['mkmen', 'men', 'him', 'gentleman'],
  rojo: ['red', 'scarlet'],
  rosado: ['pink', 'rose', 'rosy'],
  rosa: ['pink', 'rose', 'rosy'],
  negro: ['black'],
  cafe: ['brown', 'brunette', 'espresso'],
  marron: ['brown', 'brunette'],
  morado: ['purple', 'plum', 'violet'],
  lila: ['lilac'],
  azul: ['blue', 'sapphire'],
  dorado: ['gold', 'golden'],
  plateado: ['silver'],
  cobre: ['copper'],
  bronce: ['bronze'],
  durazno: ['peach'],
  claro: ['light', 'ivory'],
  oscuro: ['deep', 'dark'],
}

export function normalizeText(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/atplay/g, 'at play')
    .trim()
}

function singular(word: string) {
  if (word.length < 5) return word
  if (/[lrn]es$/.test(word)) return word.slice(0, -2)
  return word.endsWith('s') ? word.slice(0, -1) : word
}

const toWords = (text: string) => normalizeText(text).split(' ').filter(Boolean).map(singular)

/** ¿Difieren en una sola letra (cambiada, sobrante, faltante o intercambiada con la vecina)? */
function isOneTypoAway(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length === b.length) {
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    )
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}

type Indexed = { words: string[]; sku: string }

function scoreToken(token: string, { words, sku }: Indexed, allowTypos: boolean) {
  if (sku && token.length >= 3 && sku.startsWith(token)) return 5
  if (words.includes(token)) return words[0] === token ? 4.5 : 4
  if (words.some((word) => word.startsWith(token))) return 3
  // Los primeros sinónimos pesan más; «dorada» usa los de «dorado».
  const synonyms = SYNONYMS[token] ?? SYNONYMS[token.replace(/a$/, 'o')] ?? []
  const match = synonyms.findIndex((synonym) => words.includes(singular(synonym)))
  if (match >= 0) return 2.5 - match / 10 + (words[0] === singular(synonyms[match]) ? 0.05 : 0)
  if (allowTypos && token.length >= 4 && words.some((word) => isOneTypoAway(token, word))) return 1
  return 0
}

/**
 * Productos que contienen todas las palabras buscadas, del más parecido al menos parecido.
 * Los errores de escritura solo se perdonan si nada coincide tal cual.
 */
export function searchProducts<T extends SearchableProduct>(products: T[], query: string): T[] {
  const allTokens = toWords(query)
  if (allTokens.length === 0) return products
  const meaningful = allTokens.filter((token) => !STOPWORDS.has(token))
  const tokens = meaningful.length > 0 ? meaningful : allTokens

  const indexed = products.map((product) => ({
    product,
    index: { words: toWords(`${product.name} ${product.category ?? ''}`), sku: normalizeText(product.sku ?? '') },
  }))

  const run = (allowTypos: boolean) =>
    indexed
      .map(({ product, index }) => {
        const scores = tokens.map((token) => scoreToken(token, index, allowTypos))
        return { product, score: scores.includes(0) ? 0 : scores.reduce((sum, score) => sum + score, 0) }
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ product }) => product)

  const exact = run(false)
  return exact.length > 0 ? exact : run(true)
}
