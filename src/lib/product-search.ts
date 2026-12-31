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
/** Qué tan flexible es la búsqueda: tal cual, o perdonando errores y partes de palabra. */
type Mode = 'strict' | 'loose'

/** Cuántas letras del comienzo de `word` cubre lo escrito; 0 si no coincide. */
function prefixLength(token: string, word: string, mode: Mode) {
  if (word.startsWith(token)) return token.length
  if (mode === 'strict' || token.length < 4) return 0
  // Con error también vale una palabra a medio escribir: «lumino» → «luminosa».
  return [token.length, token.length + 1, token.length - 1].find((n) => n <= word.length && isOneTypoAway(token, word.slice(0, n))) ?? 0
}

/** «c130» y «semishine» son dos palabras en el nombre: «C 130», «Semi-Shine». */
const joinsWords = (token: string, first: string, second: string) =>
  token.length > first.length && token.startsWith(first) && (first + second).startsWith(token)

// En la caja viene el SKU sin el «10» del comienzo.
const matchesSku = (token: string, sku: string) =>
  token.length >= 3 && (sku.startsWith(token) || (token.length >= 4 && sku.startsWith(`10${token}`)))

// Los primeros sinónimos pesan más; «dorada» usa los de «dorado».
const synonymsOf = (token: string) => (SYNONYMS[token] ?? SYNONYMS[token.replace(/a$/, 'o')] ?? []).map(singular)

function scoreToken(token: string, { words, sku }: Indexed, mode: Mode) {
  if (matchesSku(token, sku)) return 5
  if (words.includes(token)) return words[0] === token ? 4.5 : 4
  if (words.some((word) => word.startsWith(token))) return 3
  if (words.some((word, i) => i > 0 && joinsWords(token, words[i - 1], word))) return 3
  const synonyms = synonymsOf(token)
  const match = synonyms.findIndex((synonym) => words.includes(synonym))
  if (match >= 0) return 2.5 - match / 10 + (words[0] === synonyms[match] ? 0.05 : 0)
  if (mode === 'loose' && token.length >= 4) {
    if (words.some((word) => word.includes(token))) return 1.5
    if (words.some((word) => prefixLength(token, word, mode) > 0)) return 1
  }
  return 0
}

function searchTokens(query: string) {
  const all = toWords(query)
  const meaningful = all.filter((token) => !STOPWORDS.has(token))
  return meaningful.length > 0 ? meaningful : all
}

/**
 * Productos que contienen todas las palabras buscadas, del más parecido al menos parecido.
 * Si nada coincide tal cual, perdona errores de escritura; y si aun así no hay nada,
 * deja los que tienen la mayoría de las palabras.
 */
export function searchProducts<T extends SearchableProduct>(products: T[], query: string): T[] {
  const tokens = searchTokens(query)
  if (tokens.length === 0) return products

  const indexed = products.map((product) => ({
    product,
    index: { words: toWords(`${product.name} ${product.category ?? ''}`), sku: normalizeText(product.sku ?? '') },
  }))

  const run = (mode: Mode, required: number) =>
    indexed
      .map(({ product, index }) => {
        const scores = tokens.map((token) => scoreToken(token, index, mode))
        const matched = scores.filter((score) => score > 0).length
        // Tener una palabra más pesa siempre más que tenerla mejor escrita.
        return { product, score: matched < required ? 0 : matched * 100 + scores.reduce((sum, score) => sum + score, 0) }
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ product }) => product)

  const exact = run('strict', tokens.length)
  if (exact.length > 0) return exact
  const similar = run('loose', tokens.length)
  if (similar.length > 0 || tokens.length < 3) return similar
  return run('loose', Math.floor(tokens.length / 2) + 1)
}

export type TextPart = { text: string; match: boolean }

/** Parte un texto para resaltar lo que coincide con la búsqueda, con las mismas reglas de `searchProducts`. */
export function highlightMatches(text: string, query: string): TextPart[] {
  const source = text.normalize('NFC')
  const tokens = searchTokens(query)
  const words = [...source.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ start: m.index, length: m[0].length, word: normalizeText(m[0]) }))
  const marked = new Array<boolean>(source.length).fill(false)
  const mark = (start: number, length: number) => marked.fill(true, start, start + length)

  for (const token of tokens) {
    const synonyms = synonymsOf(token)
    const run = (mode: Mode) => {
      let found = false
      words.forEach(({ start, length, word }, i) => {
        const next = words[i + 1]
        const prefix = prefixLength(token, word, mode)
        const inside = mode === 'loose' && token.length >= 4 ? word.indexOf(token) : -1
        if (singular(word) === token) mark(start, length)
        else if (prefix > 0) mark(start, prefix)
        else if (matchesSku(token, word)) mark(start + word.indexOf(token), token.length)
        else if (synonyms.includes(singular(word))) mark(start, length)
        else if (inside >= 0) mark(start + inside, token.length)
        else if (next && joinsWords(token, word, next.word)) {
          mark(start, length)
          mark(next.start, token.length - word.length)
        } else return
        found = true
      })
      return found
    }
    if (!run('strict')) run('loose')
  }

  const parts: TextPart[] = []
  for (let i = 0; i < source.length; i++) {
    const last = parts.at(-1)
    if (last && last.match === marked[i]) last.text += source[i]
    else parts.push({ text: source[i], match: marked[i] })
  }
  return parts
}
