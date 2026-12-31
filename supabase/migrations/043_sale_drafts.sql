-- ============================================================
-- SeguimientoPro — Migración 043: borradores de ventas
-- Ventas a medias guardadas en la cuenta, para seguirlas desde cualquier equipo.
-- Viven en su propia tabla: no descuentan existencias, no suman en ninguna cifra
-- ni gastan número de venta. No cambia datos existentes. Aplicar ANTES de publicar el código.
-- ============================================================

CREATE TABLE IF NOT EXISTS sale_drafts (
    id          UUID PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    -- El formulario tal como quedó; la app descarta lo que no tenga la forma esperada.
    data        JSONB NOT NULL CHECK (jsonb_typeof(data) = 'object' AND octet_length(data::TEXT) <= 100000),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sale_drafts_business ON sale_drafts(business_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_sale_drafts_updated ON sale_drafts;
CREATE TRIGGER trg_sale_drafts_updated BEFORE UPDATE ON sale_drafts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE sale_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sale_drafts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sale_drafts TO authenticated, service_role;

DROP POLICY IF EXISTS sale_drafts_policy ON sale_drafts;
CREATE POLICY sale_drafts_policy ON sale_drafts FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));
