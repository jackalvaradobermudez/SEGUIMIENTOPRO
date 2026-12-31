-- ============================================================
-- SeguimientoPro — Migración 039: aviso de recompra
-- 1. products.repurchase_days: cuánto dura una unidad. NULL usa el estimado de la app; 0 no avisa.
-- 2. contact_consents.purpose: autorizar recordatorios de pago no autoriza avisos de productos (Ley 2300 de 2023, art. 5).
--    v_client_consents sigue mostrando solo la de pagos; v_product_consents, la de productos.
-- 3. repurchase_followups: a quién se le escribió, se aplazó o se descartó.
-- 4. v_client_purchases: qué compró cada cliente y cuándo.
-- No cambia ventas ni autorizaciones guardadas. Aplicar ANTES de publicar el código.
-- ============================================================

-- 1. DURACIÓN
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS repurchase_days SMALLINT CHECK (repurchase_days BETWEEN 0 AND 730);

-- 2. AUTORIZACIÓN POR FINALIDAD
ALTER TABLE contact_consents
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'payments' CHECK (purpose IN ('payments', 'products'));

CREATE OR REPLACE VIEW v_client_consents WITH (security_invoker = true) AS
SELECT DISTINCT ON (client_id, channel)
  business_id, client_id, channel, granted, source, created_at
FROM contact_consents
WHERE purpose = 'payments'
ORDER BY client_id, channel, id DESC;

CREATE OR REPLACE VIEW v_product_consents WITH (security_invoker = true) AS
SELECT DISTINCT ON (client_id, channel)
  business_id, client_id, channel, granted, source, created_at
FROM contact_consents
WHERE purpose = 'products'
ORDER BY client_id, channel, id DESC;

-- 3. SEGUIMIENTO
CREATE TABLE IF NOT EXISTS repurchase_followups (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    client_id    UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    action       TEXT NOT NULL CHECK (action IN ('sent', 'snoozed', 'dismissed')),
    -- Producto y fecha de la compra que se acaba: si vuelve a comprar, el aviso se reactiva solo.
    keys         TEXT[] NOT NULL CHECK (cardinality(keys) > 0),
    hidden_until DATE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((action = 'snoozed') = (hidden_until IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_repurchase_followups_business ON repurchase_followups(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repurchase_followups_client ON repurchase_followups(client_id);

ALTER TABLE repurchase_followups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON repurchase_followups FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON repurchase_followups TO authenticated, service_role;

DROP POLICY IF EXISTS repurchase_followups_select ON repurchase_followups;
CREATE POLICY repurchase_followups_select ON repurchase_followups FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS repurchase_followups_insert ON repurchase_followups;
CREATE POLICY repurchase_followups_insert ON repurchase_followups FOR INSERT
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id AND c.business_id = repurchase_followups.business_id)
  );

DROP POLICY IF EXISTS repurchase_followups_delete ON repurchase_followups;
CREATE POLICY repurchase_followups_delete ON repurchase_followups FOR DELETE
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- 4. COMPRAS POR CLIENTE
CREATE OR REPLACE VIEW v_client_purchases WITH (security_invoker = true) AS
SELECT
  s.business_id,
  s.client_id,
  i.product_id,
  s.sale_date,
  SUM(i.quantity) AS quantity
FROM sale_items i
JOIN sales s ON s.id = i.sale_id
WHERE i.product_id IS NOT NULL AND s.deleted_at IS NULL AND s.status <> 'cancelled'
GROUP BY s.business_id, s.client_id, i.product_id, s.sale_date;

REVOKE ALL ON v_product_consents, v_client_purchases FROM anon;
GRANT SELECT ON v_product_consents, v_client_purchases TO authenticated, service_role;
