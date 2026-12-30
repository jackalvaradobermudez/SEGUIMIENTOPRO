'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { FileText, FileSpreadsheet, Trash2, Upload, Package } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { parseLocalDate } from '@/lib/birthday'
import { ImportResult, type ImportSummary } from '@/components/ui/import-result'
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
          <p className="page-subtitle">Sube tus facturas (PDF) y tus inventarios (Excel) para importarlos</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Factura PDF */}
        <div className="sp-card">
          <div className="sp-card-header flex flex-row items-center gap-2 !pb-3">
            <FileText size={18} className="text-slate-400" />
            <h3 className="text-base font-bold text-[var(--text-primary)]">Subir factura (PDF)</h3>
          </div>
          <div className="sp-card-content !pt-2">
            <p className="mb-4 text-sm text-[var(--text-secondary)]">
              Guarda tus facturas de compra en PDF para tenerlas siempre a mano.
            </p>
            <input
              ref={invoiceInput}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => handleInvoice(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => invoiceInput.current?.click()}
              className="quick-link cursor-pointer"
            >
              <Upload size={16} />
              {uploading ? 'Subiendo...' : 'Subir PDF'}
            </button>
          </div>
        </div>

        {/* Inventario Excel */}
        <div className="sp-card">
          <div className="sp-card-header flex flex-row items-center gap-2 !pb-3">
            <FileSpreadsheet size={18} className="text-slate-400" />
            <h3 className="text-base font-bold text-[var(--text-primary)]">Importar inventario (Excel)</h3>
          </div>
          <div className="sp-card-content !pt-2">
            <p className="mb-4 text-sm text-[var(--text-secondary)]">
              Sube tu Excel con productos (nombre, SKU, precio, stock, lote y vencimiento) y el sistema los importa a Productos.
            </p>
            <input
              ref={excelInput}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleExcel(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => excelInput.current?.click()}
              className="quick-link cursor-pointer"
            >
              <Upload size={16} />
              {uploading ? 'Leyendo...' : 'Subir Excel'}
            </button>
          </div>
        </div>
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
          <div className="sp-card-header flex flex-row items-center justify-between !pb-3">
            <div className="flex flex-row items-center gap-2">
              <Package size={18} className="text-slate-400" />
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {preview.length} productos detectados
              </h3>
            </div>
            <button type="button" onClick={handleImport} disabled={uploading} className="quick-link cursor-pointer">
              {uploading ? 'Importando...' : `Importar ${preview.length} productos`}
            </button>
          </div>
          <div className="sp-card-content !pt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-[var(--text-secondary)]">
                  <th className="px-3 py-2 font-semibold">Nombre</th>
                  <th className="px-3 py-2 font-semibold">SKU</th>
                  <th className="px-3 py-2 text-right font-semibold">Precio</th>
                  <th className="px-3 py-2 text-right font-semibold">Stock</th>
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

      {/* Lista de documentos */}
      <div className="section-header mt-10">
        <h2 className="section-title">Documentos subidos</h2>
      </div>
      <div className="sp-card">
        <div className="sp-card-content !pt-6">
          {documents.length === 0 ? (
            <div className="empty-placeholder">
              <FileText size={32} color="var(--text-subtle)" />
              <p>Aún no has subido documentos.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {doc.file_type === 'invoice' ? (
                      <FileText size={18} className="shrink-0 text-blue-500" />
                    ) : (
                      <FileSpreadsheet size={18} className="shrink-0 text-emerald-500" />
                    )}
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">{doc.filename}</span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {doc.file_type === 'invoice' ? 'Factura' : 'Inventario'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc)}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-[var(--text-secondary)] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-[var(--danger-500)]"
                    aria-label="Eliminar documento"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
