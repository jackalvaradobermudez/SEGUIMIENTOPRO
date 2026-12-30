const PAGE = 1000

/** Lee todas las filas: la base de datos entrega como máximo 1.000 por consulta. Devuelve null si algo falla. */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[] | null> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error || !data) return null
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}
