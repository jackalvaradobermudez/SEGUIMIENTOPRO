import { Chip, ChipRow } from '@/components/ui/kit'

/** Filtros a la vista, de los que se elige uno. */
export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <ChipRow label={label}>
      {options.map((option) => (
        <Chip key={option.value} pressed={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
          {option.count !== undefined && <span className="tabular-nums opacity-75">{option.count}</span>}
        </Chip>
      ))}
    </ChipRow>
  )
}
