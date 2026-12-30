/** Agrupa las fichas que son el mismo producto en otro tono, aroma o tipo de piel. */

export type OptionKind = 'tono' | 'aroma' | 'tipo de piel'

type Rule = { title: string; kind: OptionKind; match: RegExp }

const EDITION = '(?:de )?Edición (?:Limitada|Especial)'

// `match` captura la opción. Lo que no coincide con ninguna regla se queda como una ficha suelta.
const RULES: Rule[] = [
  { title: 'Base TimeWise 3D Luminosa', kind: 'tono', match: /^Base (?:de Maquillaje )?TimeWise 3D Luminos[ao] (.+)$/i },
  { title: 'Base TimeWise 3D Mate', kind: 'tono', match: /^Base (?:de Maquillaje )?TimeWise 3D Mate (.+)$/i },
  { title: 'Base TimeWise 3D', kind: 'tono', match: /^Base de Maquillaje TimeWise 3D (.+)$/i },
  { title: 'Matte 3D Foundation', kind: 'tono', match: /^Matte 3D Foundation (.+?)(?: \(Mate\))?$/i },
  { title: 'CC Cream con FPS 15 Mary Kay', kind: 'tono', match: /^CC Cream - .+ FPS 15 Mary Kay (.+)$/i },
  { title: 'Maquillaje Líquido Mate Mary Kay At Play', kind: 'tono', match: /^Maquillaje Líquido Mate Mary Kay At Play (.+)$/i },
  { title: 'Polvo Fijador con Acabado Sedoso Mary Kay', kind: 'tono', match: /^Polvo Fijador con Acabado Sedoso Mary Kay (.+)$/i },
  { title: 'Polvo Mineral Compacto Mary Kay', kind: 'tono', match: /^Polvo Mineral Compacto Mary Kay - (.+)$/i },
  { title: 'Corrector para Ojos Multi-Beneficios Mary Kay', kind: 'tono', match: /^Mary Kay Corrector Para Ojos Multi-Beneficios (.+)$/i },

  { title: 'Brillo Labial Mary Kay Edición Limitada', kind: 'tono', match: /^Brillo Labial Mary Kay Edición Limitada (.+?)(?: Brillante| Cream)?$/i },
  { title: 'Brillo Labial Mary Kay', kind: 'tono', match: /^Brillo Labial Mary Kay (?:- )?(.+)$/i },
  { title: 'Labial en Gel Semi-Mate Mary Kay', kind: 'tono', match: /^Labial En Gel Semi-Mate Mary Kay (.+?)(?: Semi-matte| Mate)?$/i },
  { title: 'Labial Gel Semi-Shine Mary Kay', kind: 'tono', match: /^Labial Gel Semi-Shine Mary Kay (.+?)(?: Shine)?$/i },
  { title: 'Labial Líquido Brilloso Mary Kay At Play', kind: 'tono', match: /^Labial Líquido Brilloso Mary Kay At Play (.+)$/i },
  { title: 'Labial Líquido Mate Mary Kay At Play', kind: 'tono', match: /^Labial Líquido Mate Mary Kay At Play (.+)$/i },
  { title: 'Labial Mate Mary Kay', kind: 'tono', match: /^Labial Mate Mary Kay (.+)$/i },
  { title: 'Labial Tinted Lip Oil Super Brillante Mary Kay', kind: 'tono', match: /^Labial Tinted Lip Oil .+ \((.+)\)$/i },
  { title: 'Bálsamo Labial Mary Kay At Play', kind: 'tono', match: /^Bálsamo Labial Mary Kay At Play Edición Especial (.+)$/i },
  { title: 'Bálsamo para Labios con Color Mary Kay', kind: 'tono', match: new RegExp(`^Bálsamo Para Labios con Color Mary Kay®? (.+?) ${EDITION}$`, 'i') },
  { title: 'Delineador para Labios a Prueba de Agua Mary Kay', kind: 'tono', match: /^Delineador para Labios a Prueba de Agua Mary Kay (.+)$/i },
  { title: 'Lápiz Delineador para Labios', kind: 'tono', match: /^Lápiz Delineador para Labios - (.+)$/i },

  { title: 'Delineador para Ojos a Prueba de Agua Mary Kay', kind: 'tono', match: /^Delineador para Ojos a Prueba de Agua Mary Kay (.+)$/i },
  { title: 'Delineador Metálico Líquido para Ojos At Play', kind: 'tono', match: /^Delineador Metálico líquido para ojos At Play (.+)$/i },
  { title: 'Lápiz Delineador para Ojos Mary Kay At Play', kind: 'tono', match: /^Lápiz Delineador para Ojos (?:Mary Kay )?At Play (.+)$/i },
  { title: 'Dúo de Cejas Mary Kay At Play', kind: 'tono', match: /^Dúo de Cejas Mary Kay At Play (.+)$/i },
  { title: 'Gel Voluminizador para Cejas Mary Kay', kind: 'tono', match: /^Gel Voluminizador Cejas Mary Kay (.+)$/i },
  { title: 'Lápiz Definidor para Cejas Mary Kay', kind: 'tono', match: /^Lápiz Definidor para Cejas Mary Kay (.+)$/i },
  { title: 'Dúo de Sombras Mary Kay At Play', kind: 'tono', match: new RegExp(`^Dúos? de Sombras (?:Mary Kay )?At Play (?:${EDITION} )?(.+)$`, 'i') },
  { title: 'Cuarteto de Sombras para Ojos Mary Kay', kind: 'tono', match: /^Cuarteto de Sombras para Ojos Mary Kay (.+)$/i },
  { title: 'Sombras Compactas Mary Kay Chromafusion', kind: 'tono', match: /^Sombras Compactas Mary Kay Chromafusion (.+)$/i },
  { title: 'Sombras con Brillos para Ojos en Barra Mary Kay', kind: 'tono', match: /^Sombras con Brillos para Ojos en Barra Mary Kay Edición Limitada (.+?)(?: Brillante)?$/i },
  { title: 'Sombra para Ojos en Barra At Play', kind: 'tono', match: /^Sombra para ojos en barra At Play (.+)$/i },
  { title: 'Base para Sombras con Color Mary Kay At Play', kind: 'tono', match: /^Mary Kay At Play Base para Sombras con color (.+)$/i },
  { title: 'Sombra & Rubor en Crema Mary Kay At Play', kind: 'tono', match: /^Sombra & Rubor en Crema Mary Kay At Play (.+)$/i },

  { title: 'Dúo de Rubor en Polvo Mary Kay At Play', kind: 'tono', match: /^Dúos? de Rubor en Polvo Mary Kay At Play (.+)$/i },
  { title: 'Rubor Compacto Mary Kay Chromafusion', kind: 'tono', match: /^Rubor Compacto Mary Kay Chromafusion (.+)$/i },
  { title: 'Rubor en Barra Mary Kay Edición Limitada', kind: 'tono', match: /^Rubor en Barra Mary Kay Edición Limitada \((.+)\)$/i },
  { title: 'Rubor en Crema para Labios y Mejillas', kind: 'tono', match: /^Rubor en Crema para Labios y Mejillas (.+)$/i },

  { title: 'Gel para Ducha con Aroma Mary Kay', kind: 'aroma', match: /^Gel para Ducha con Aroma Mary Kay (.+)$/i },
  { title: 'Loción Corporal con Aroma Mary Kay', kind: 'aroma', match: /^Loción Corporal (?:con Aroma Mary Kay|Mary Kay con Aroma) (.+)$/i },
  { title: 'Spray Corporal con Aroma Mary Kay', kind: 'aroma', match: /^Spray Corporal Mary Kay con aroma (.+)$/i },
  { title: 'Crema para Manos con Karité Satin Hands', kind: 'aroma', match: /^Crema para Manos con Karité Satin Hands (.+)$/i },
  { title: 'Crema para Manos con Aroma', kind: 'aroma', match: /^Crema para manos con aroma (.+?)(?: Mary Kay Edición Limitada)?$/i },

  ...['Combinación Ideal Avanzada TimeWise', 'Combinación Ideal TimeWise', 'Set Básico TimeWise', 'Limpiador Facial 4 en 1 TimeWise', 'Loción Facial Humectante con Antioxidantes TimeWise'].map(
    (title): Rule => ({ title, kind: 'tipo de piel', match: new RegExp(`^${title}®? (Combinada a Grasa|Normal a Seca)$`, 'i') }),
  ),
]

/** «COPPER DAZE» → «Copper Daze»; «Black BLACK» → «Black». */
function cleanOption(option: string) {
  const words = option
    .trim()
    .split(/\s+/)
    .map((word) => (/^\p{Lu}{3,}$/u.test(word) ? word[0] + word.slice(1).toLowerCase() : word))
  const half = words.length / 2
  const repeated =
    Number.isInteger(half) && words.slice(0, half).join(' ').toLowerCase() === words.slice(half).join(' ').toLowerCase()
  const text = (repeated ? words.slice(0, half) : words).join(' ')
  return text[0].toUpperCase() + text.slice(1)
}

export function splitOption(name: string) {
  for (const { title, kind, match } of RULES) {
    const option = name.trim().match(match)?.[1]
    if (option) return { title, kind, option: cleanOption(option) }
  }
  return null
}

export type LineOption<T> = { item: T; label: string }
export type ProductLine<T> = { key: string; title: string; kind: OptionKind | null; options: LineOption<T>[] }

/** Una línea por producto, en el orden en que aparece su primera ficha. */
export function groupLines<T extends { id: string; name: string; sku: string | null }>(items: T[]): ProductLine<T>[] {
  const lines = new Map<string, ProductLine<T>>()
  for (const item of items) {
    const split = splitOption(item.name)
    const key = split?.title ?? item.id
    const line = lines.get(key) ?? { key, title: split?.title ?? item.name, kind: split?.kind ?? null, options: [] }
    line.options.push({ item, label: split?.option ?? item.name })
    lines.set(key, line)
  }

  return [...lines.values()].map((line) => {
    // Con una sola opción no hay nada que elegir: se muestra el nombre completo.
    if (line.options.length === 1) return { ...line, title: line.options[0].item.name, kind: null }
    const repeated = (label: string) => line.options.filter((o) => o.label === label).length > 1
    return {
      ...line,
      options: line.options
        .map((o) => ({ ...o, label: repeated(o.label) ? `${o.label} (${o.item.sku ?? 'sin SKU'})` : o.label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es', { numeric: true })),
    }
  })
}
