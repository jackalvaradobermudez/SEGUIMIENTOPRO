const SHOWN = 20

export type ImportSummary = { count: number; repeated: string[] }

/** Qué se importó y qué se dejó igual porque ya existía. */
export function ImportResult({ summary, noun, hint }: { summary: ImportSummary; noun: [one: string, many: string]; hint: string }) {
  const { count, repeated } = summary
  const units = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`
  return (
    <div role="status" id="import-result" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-semibold">
        {count > 0 ? `Se ${count === 1 ? 'importó' : 'importaron'} ${units(count)}.` : 'No se importó nada nuevo.'}{' '}
        {units(repeated.length)} ya {repeated.length === 1 ? 'existía y quedó' : 'existían y quedaron'} igual.
      </p>
      <p className="mt-1">{hint}</p>
      <ul className="mt-2 list-disc pl-5">
        {repeated.slice(0, SHOWN).map((name, i) => (
          <li key={i}>{name}</li>
        ))}
      </ul>
      {repeated.length > SHOWN && <p className="mt-1">Y {repeated.length - SHOWN} más.</p>}
    </div>
  )
}
