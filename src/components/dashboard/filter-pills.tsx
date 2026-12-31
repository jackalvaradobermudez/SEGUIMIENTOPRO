import { Chip, ChipRow } from '@/components/ui/kit'

interface FilterPillsProps {
  options: Array<{ key: string; label: string; count?: number }>
  active: string
  onChange: (key: string) => void
  label?: string
}

export function FilterPills({ options, active, onChange, label = 'Filtrar' }: FilterPillsProps) {
  return (
    <ChipRow label={label}>
      {options.map((opt) => (
        <Chip key={opt.key} pressed={active === opt.key} onClick={() => onChange(opt.key)}>
          {opt.label}
          {opt.count !== undefined && <span className="tabular-nums opacity-75">{opt.count}</span>}
        </Chip>
      ))}
    </ChipRow>
  )
}
