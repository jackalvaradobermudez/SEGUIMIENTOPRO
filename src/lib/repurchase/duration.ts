/** Cuánto dura una unidad según su tipo, para avisar antes de que se acabe. */

export const MAX_REPURCHASE_DAYS = 730

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// Días con uso diario. Son estimados propios, no datos de la compañía: el negocio los cambia en cada
// producto y, con tres compras, los reemplaza el ritmo de la clienta. Vale la primera regla que coincide;
// null es algo que no se acaba o no se repone.
const RULES: [RegExp, number | null][] = [
  [/combinacion ideal|set basico|set rutina|set am\/pm|repair .*collection/, 75],
  [/satin (lips|hands)|cuidado de las manos/, 90],
  [/^set |^comparte |\bmuestra\b|vaci[ao]\b|paleta|palette/, null],
  [/brocha|esponja|aplicador|cepillo|espatula|espejo|bandeja|cabezales|toallas|rollo de viaje|sistema para/, null],

  [/pestanina|mascara de pestanas/, 90],
  [/ceja/, 150],
  [/corrector/, 120],
  [/delineador|lapiz/, 120],
  [/sombra|rubor|iluminador|bronceador|para contorno|contorno de rostro|multifuncional/, 240],
  [/fijador de maquillaje/, 90],
  [/polvo/, 120],
  [/\bbase\b|foundation|cc cream|maquillaje liquido/, 90],
  [/labial|labios/, 120],

  [/parches/, 30],
  [/protector solar/, 45],
  [/contorno de (los )?ojos|parpados|bolsas/, 90],
  [/desmaquillante|limpiador|agua micelar/, 60],
  [/exfoliante|mascarilla/, 90],
  [/tonico/, 75],
  [/gel (para|de) ducha/, 45],
]

const CATEGORIES: [RegExp, number][] = [
  [/maquillaje/, 120],
  [/fragancia|perfum/, 120],
  [/cuerpo|corporal/, 45],
  [/piel|facial/, 60],
]

/** Solo estima productos de belleza: en otro negocio, «base» o «polvo» pueden ser cualquier cosa. */
export function estimateDuration(name: string, category: string | null): number | null {
  const byCategory = CATEGORIES.find(([match]) => match.test(plain(category ?? '')))
  if (!byCategory) return null
  const rule = RULES.find(([match]) => match.test(plain(name)))
  return rule ? rule[1] : byCategory[1]
}
