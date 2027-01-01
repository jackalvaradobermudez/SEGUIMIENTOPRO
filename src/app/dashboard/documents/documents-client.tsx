'use client'

import { useRef, useState, type RefObject } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { FileText, FileSpreadsheet, Trash2, Upload, type LucideIcon } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { parseLocalDate } from '@/lib/birthday'
import { Button } from '@/components/ui/button'
import { ImportResult, type ImportSummary } from '@/components/ui/import-result'
import { Row, RowList, SectionTitle } from '@/components/ui/kit'
import { importProductsAction, saveDocumentAction, deleteDocumentAction } from './actions'
import type { DocumentRow } from './page'

type ParsedProduct = {
  name: string
  sku: string | null
  category: string | null
  price: number
  stock: number | null
  lot: string | null
  expiryDate: string | null
}

const pad2 = (n: number) => String(n).padStart(2, '0')

function toNum(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function normalizeDate(v: unknown): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${v.getFullYear()}-${pad2(v.getMonth() + 1)}-${pad2(v.getDate())}`
  }
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v)
    if (d) return `${d.y}-${pad2(d.m)}-${pad2(d.d)}`
    return null
  }
  if (typeof v === 'string') {
    const date = parseLocalDate(v)
    if (date) return date
    // 31/02/2027 no existe: mejor sin fecha que con una inventada.
    if (/^\d+[-/.]\d+[-/.]\d+/.test(v.trim())) return null
    const d = new Date(v)
    if (!Number.isNaN(d.getTime())) {
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
    }
  }
  return null
}

function findKey(keys: string[], candidates: string[]): string | undefined {
  const normalized = keys.map((k) => ({ raw: k, n: String(k).trim().toLowerCase() }))
  // 1) coincidencia exacta (prioridad sobre "contiene", para evitar confundir
  //    "ID Producto" con "Producto"/"Nombre").
  for (const c of candidates) {
    const hit = normalized.find((k) => k.n === c)
    if (hit) return hit.raw
  }
  // 2) contiene
  for (const c of candidates) {
    const hit = normalized.find((k) => k.n.includes(c))
    if (hit) return hit.raw
  }
  return undefined
}

function mapRows(rows: Record<string, unknown>[]): ParsedProduct[] {
  if (rows.length === 0) return []
  const keys = Object.keys(rows[0])
  const nameKey = findKey(keys, ['nombre', 'name', 'descripcion', 'descripción', 'articulo', 'artículo'])
  const skuKey = findKey(keys, ['sku', 'código', 'codigo', 'referencia'])
  const catKey = findKey(keys, ['categoria', 'categoría', 'categor', 'linea', 'línea'])
  const priceKey = findKey(keys, ['precio', 'price', 'valor', 'pvp'])
  const stockKey = findKey(keys, ['stock', 'existencia', 'cantidad', 'unidades', 'cant'])
  const lotKey = findKey(keys, ['lote', 'batch'])
  const expKey = findKey(keys, ['vencimiento', 'caducidad', 'expiry', 'expira', 'venc'])

  if (!nameKey) return []

  return rows
    .filter((r) => r && r[nameKey] != null && String(r[nameKey]).trim() !== '')
    .map((r) => ({
      name: String(r[nameKey]).trim(),
      sku: skuKey && r[skuKey] != null ? String(r[skuKey]).trim() : null,
      category: catKey && r[catKey] != null ? String(r[catKey]).trim() : null,
      price: toNum(priceKey ? r[priceKey] : null) ?? 0,
      stock: stockKey ? toNum(r[stockKey]) : null,
      lot: lotKey && r[lotKey] != null ? String(r[lotKey]).trim() : null,
      expiryDate: expKey ? normalizeDate(r[expKey]) : null,
    }))
}

function parseExcel(file: File): Promise<ParsedProduct[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const wb = XLSX.read(reader.result, { type: 'array', cellDates: true, dateNF: 'dd/mm/yyyy' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: true }) as Record<string, unknown>[]
        resolve(mapRows(rows))
      } catch (e) {
        reject(e)
      }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-600)]">
      <Icon size={20} />
    </span>
  )
}

function UploadCard({
  icon,
  title,
  text,
  accept,
  inputRef,
  onFile,
  disabled,
  label,
}: {
  icon: LucideIcon
  title: string
  text: string
  accept: string
  inputRef: RefObject<HTMLInputElement | null>
  onFile: (file: File | undefined) => void
  disabled: boolean
  label: string
}) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-white p-5">
      <div className="flex items-start gap-3">
        <RowIcon icon={icon} />
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-[15px] text-[var(--text-secondary)]">{text}</p>
        </div>
      </div>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <Button variant="outline" disabled={disabled} onClick={() => inputRef.current?.click()} className="mt-auto h-12 w-full">
        <Upload /> {label}
      </Button>
    </section>
  )
}

export default function DocumentsClient({
  businessId,
  documents,
}: {
  businessId: string
  documents: DocumentRow[]
}) {
  const router = useRouter()
  const supabase = createClient()

  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState<ParsedProduct[]>([])
  const [excelFile, setExcelFile] = useState<File | null>(null)
  const [summary, setSummary] = useState<ImportSummary | null>(null)

  const invoiceInput = useRef<HTMLInputElement>(null)
  const excelInput = useRef<HTMLInputElement>(null)

  function storagePath(file: File) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    return `${businessId}/${file.lastModified}-${file.size}-${safeName}`
  }

  async function uploadToStorage(file: File): Promise<string | null> {
    const path = storagePath(file)
    const { error } = await supabase.storage.from('documents').upload(path, file)
    if (error) {
      toast.error('No se pudo subir el archivo: ' + error.message)
      return null
    }
    return path
  }

  async function handleInvoice(file: File | undefined) {
    if (!file) return
    setUploading(true)
    const path = await uploadToStorage(file)
    if (path) {
      const result = await saveDocumentAction({ filename: file.name, storagePath: path, fileType: 'invoice' })
      if (result?.error) toast.error(result.error)
      else toast.success('Factura subida correctamente')
      router.refresh()
    }
    if (invoiceInput.current) invoiceInput.current.value = ''
    setUploading(false)
  }

  async function handleExcel(file: File | undefined) {
    if (!file) return
    setSummary(null)
    setUploading(true)
    try {
      const parsed = await parseExcel(file)
      if (parsed.length === 0) {
        toast.error('No se encontraron productos válidos en el archivo.')
      } else {
        setPreview(parsed)
        setExcelFile(file)
        toast.success(`Se detectaron ${parsed.length} productos. Revisa y confirma.`)
      }
    } catch {
      toast.error('No se pudo leer el Excel.')
    }
    if (excelInput.current) excelInput.current.value = ''
    setUploading(false)
  }

  async function handleImport() {
    if (preview.length === 0) return
    setUploading(true)
    const result = await importProductsAction(preview)
    if ('error' in result) {
      toast.error(result.error)
      setUploading(false)
      return
    }
    const alreadySaved = !!excelFile && documents.some((doc) => doc.storage_path === storagePath(excelFile))
    if (excelFile && result.count > 0 && !alreadySaved) {
      const path = await uploadToStorage(excelFile)
      if (path) {
        await saveDocumentAction({ filename: excelFile.name, storagePath: path, fileType: 'inventory' })
      }
    }
    if (result.repeated.length > 0) setSummary({ count: result.count, repeated: result.repeated })
    else toast.success(result.count === 1 ? '1 producto importado' : `${result.count} productos importados`)
    setPreview([])
    setExcelFile(null)
    router.refresh()
    setUploading(false)
  }

  async function handleDelete(doc: DocumentRow) {
    if (!window.confirm(`¿Eliminar "${doc.filename}"?`)) return
    const result = await deleteDocumentAction(doc.id)
    if (result?.error) {
      toast.error(result.error)
      return
    }
    await supabase.storage.from('documents').remove([doc.storage_path])
    toast.success('Documento eliminado')
    router.refresh()
  }

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Documentos</h1>
          <p className="page-subtitle">Guarda tus facturas y sube tu inventario desde Excel</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <UploadCard
          icon={FileText}
          title="Factura en PDF"
          text="Guárdala aquí para tenerla siempre a mano."
          accept="application/pdf"
          inputRef={invoiceInput}
          onFile={handleInvoice}
          disabled={uploading}
          label={uploading ? 'Subiendo…' : 'Subir PDF'}
        />
        <UploadCard
          icon={FileSpreadsheet}
          title="Tu inventario en Excel"
          text="Con nombre, SKU, precio, existencias, lote y vencimiento. Lo revisas antes de pasarlo a Productos."
          accept=".xlsx,.xls,.csv"
          inputRef={excelInput}
          onFile={handleExcel}
          disabled={uploading}
          label={uploading ? 'Leyendo…' : 'Subir Excel'}
        />
      </div>

      {summary && (
        <div className="mt-8">
          <ImportResult
            summary={summary}
            noun={['producto', 'productos']}
            hint="Importar no cambia precios ni existencias de lo que ya tienes. Para eso, abre el producto en Productos o en Inventario."
          />
        </div>
      )}

      {/* Vista previa del Excel */}
      {preview.length > 0 && (
        <div className="sp-card mt-8">
          <div className="sp-card-header flex! flex-row flex-wrap items-center justify-between gap-3 !pb-3">
            <h2 className="text-lg font-bold">
              {preview.length === 1 ? '1 producto listo' : `${preview.length} productos listos`}
            </h2>
            <Button onClick={handleImport} disabled={uploading} className="h-12 w-full sm:w-auto">
              {uploading ? 'Importando…' : 'Pasar a Productos'}
            </Button>
          </div>
          <div className="sp-card-content !pt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-sm text-[var(--text-secondary)]">
                  <th className="px-3 py-2 font-semibold">Nombre</th>
                  <th className="px-3 py-2 font-semibold">SKU</th>
                  <th className="px-3 py-2 text-right font-semibold">Precio</th>
                  <th className="px-3 py-2 text-right font-semibold">Existencias</th>
                  <th className="px-3 py-2 font-semibold">Lote</th>
                  <th className="px-3 py-2 font-semibold">Vencimiento</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 10).map((p, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{p.name}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{p.sku ?? '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.price.toLocaleString('es-CO')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.stock ?? '—'}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{p.lot ?? '—'}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{p.expiryDate ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.length > 10 && (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Mostrando 10 de {preview.length}. Se importarán todos.
              </p>
            )}
          </div>
        </div>
      )}

      <SectionTitle>Lo que has subido</SectionTitle>
      {documents.length === 0 ? (
        <div className="empty-placeholder">
          <FileText size={32} color="var(--text-subtle)" />
          <p>Aún no has subido documentos.</p>
        </div>
      ) : (
        <RowList>
          {documents.map((doc) => {
            const Icon = doc.file_type === 'invoice' ? FileText : FileSpreadsheet
            return (
              <Row
                key={doc.id}
                lead={<RowIcon icon={Icon} />}
                title={<span className="break-all">{doc.filename}</span>}
                detail={doc.file_type === 'invoice' ? 'Factura' : 'Inventario'}
                action={
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(doc)} aria-label={`Eliminar ${doc.filename}`}>
                    <Trash2 />
                  </Button>
                }
              />
            )
          })}
        </RowList>
      )}
    </div>
  )
}
