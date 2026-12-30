import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { COUNTRIES, findProgram, PROGRAMS } from '@/lib/career'

/** Lo lee el trigger handle_new_user desde los metadatos de la cuenta. */
export type CompanyValues = {
  company: string
  company_country: string
  rank: string
  rank_since: string
  national_area: string
  referred_by: string
}

export const EMPTY_COMPANY: CompanyValues = {
  company: '',
  company_country: 'CO',
  rank: '',
  rank_since: '',
  national_area: '',
  referred_by: '',
}

const COMPANIES = [...new Set(PROGRAMS.map((p) => p.company))]
const LABEL_CLASS = 'text-slate-700 font-semibold'
const INPUT_CLASS = 'h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white'
const SELECT_CLASS =
  'h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-600'

/** Perfil opcional de consultora: al elegir la compañía aparecen los demás campos. */
export function CompanyFields({
  values,
  onChange,
  disabled,
}: {
  values: CompanyValues
  onChange: (values: CompanyValues) => void
  disabled: boolean
}) {
  const program = findProgram(values.company, values.company_country)
  const set = (changes: Partial<CompanyValues>) => onChange({ ...values, ...changes })

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="company" className={LABEL_CLASS}>¿Eres consultora de una compañía? (opcional)</Label>
        <select
          id="company"
          className={SELECT_CLASS}
          value={values.company}
          disabled={disabled}
          onChange={(e) => onChange({ ...EMPTY_COMPANY, company: e.target.value })}
        >
          <option value="">No, tengo mi propio negocio</option>
          {COMPANIES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>

      {values.company && (
        <div className="space-y-5 rounded-2xl border border-slate-200 p-4" id="company-fields">
          <p className="text-sm text-slate-500">Todo es opcional y lo puedes cambiar después.</p>
          <div className="space-y-2">
            <Label htmlFor="company_country" className={LABEL_CLASS}>País</Label>
            <select
              id="company_country"
              className={SELECT_CLASS}
              value={values.company_country}
              disabled={disabled}
              onChange={(e) => set({ company_country: e.target.value, rank: '', rank_since: '' })}
            >
              {COUNTRIES.map(({ code, name }) => (
                <option key={code} value={code}>{name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rank" className={LABEL_CLASS}>Tu rango</Label>
            {program ? (
              <select
                id="rank"
                className={SELECT_CLASS}
                value={values.rank}
                disabled={disabled}
                onChange={(e) => set({ rank: e.target.value })}
              >
                <option value="">Prefiero decirlo después</option>
                {program.ranks.map(({ name }) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            ) : (
              <Input id="rank" maxLength={80} className={INPUT_CLASS} value={values.rank} disabled={disabled} onChange={(e) => set({ rank: e.target.value })} />
            )}
          </div>
          {values.rank && (
            <div className="space-y-2">
              <Label htmlFor="rank_since" className={LABEL_CLASS}>Desde cuándo</Label>
              <Input id="rank_since" type="date" className={INPUT_CLASS} value={values.rank_since} disabled={disabled} onChange={(e) => set({ rank_since: e.target.value })} />
              <p className="text-xs text-slate-500">Si lo dejas vacío, usamos la fecha de hoy.</p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="national_area" className={LABEL_CLASS}>Área nacional</Label>
            <Input id="national_area" maxLength={80} className={INPUT_CLASS} value={values.national_area} disabled={disabled} onChange={(e) => set({ national_area: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="referred_by" className={LABEL_CLASS}>¿Quién te recomendó SeguimientoPro?</Label>
            <Input id="referred_by" maxLength={80} className={INPUT_CLASS} value={values.referred_by} disabled={disabled} onChange={(e) => set({ referred_by: e.target.value })} />
          </div>
          <p className="text-xs text-slate-500">
            SeguimientoPro es independiente. No está afiliada a ninguna compañía de venta directa ni la representa.
          </p>
        </div>
      )}
    </>
  )
}
