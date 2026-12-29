-- ============================================================
-- SeguimientoPro — Migración 011: Documentos e inventario con vencimiento
-- 1. Lote + fecha de vencimiento en productos (tracking de caducidad).
-- 2. Tabla `documents` para facturas (PDF) y excels subidos por el usuario.
-- 3. Bucket de Storage `documents` + políticas RLS (aislamiento por usuario).
-- ============================================================

-- 1. PRODUCTOS: lote y vencimiento
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS lot TEXT,
  ADD COLUMN IF NOT EXISTS expiry_date DATE;

CREATE INDEX IF NOT EXISTS idx_products_expiry
  ON products(business_id, expiry_date)
  WHERE deleted_at IS NULL;

-- 2. DOCUMENTOS: facturas (PDF) y excels subidos
CREATE TABLE IF NOT EXISTS documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  filename      TEXT NOT NULL,
  storage_path  TEXT NOT NULL,
  file_type     TEXT NOT NULL CHECK (file_type IN ('invoice', 'inventory')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS documents_policy ON documents;
CREATE POLICY documents_policy ON documents FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_documents_business
  ON documents(business_id)
  WHERE deleted_at IS NULL;

-- 3. BUCKET DE STORAGE (privado por usuario)
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

-- Políticas de acceso a los objetos del bucket (solo el dueño).
DROP POLICY IF EXISTS "documents_objects_select" ON storage.objects;
CREATE POLICY "documents_objects_select" ON storage.objects FOR SELECT
  USING (bucket_id = 'documents' AND owner = auth.uid());

DROP POLICY IF EXISTS "documents_objects_insert" ON storage.objects;
CREATE POLICY "documents_objects_insert" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'documents' AND owner = auth.uid());

DROP POLICY IF EXISTS "documents_objects_delete" ON storage.objects;
CREATE POLICY "documents_objects_delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'documents' AND owner = auth.uid());
