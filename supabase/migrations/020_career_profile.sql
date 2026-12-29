-- ============================================================
-- SeguimientoPro — Migración 020: perfil de consultora y rango
-- 1. businesses: compañía, país y datos para calcular el estatus de actividad.
--    company vacío es un negocio general: no ve nada de esto.
-- 2. rank_history: rango que declara la persona y desde cuándo. El actual es el más reciente.
-- El estatus no se guarda: se calcula con los pedidos.
-- No cambia ningún dato anterior.
-- ============================================================

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS company TEXT CHECK (length(trim(company)) BETWEEN 1 AND 60),
  ADD COLUMN IF NOT EXISTS company_country TEXT CHECK (company_country ~ '^[A-Z]{2}$'),
  ADD COLUMN IF NOT EXISTS company_joined_on DATE,
  -- Un día del último mes que contó para el estatus con pedidos que no están registrados aquí.
  ADD COLUMN IF NOT EXISTS last_active_order_on DATE,
  -- Puntos mínimos en pedidos para que un mes cuente; vacío usa los del programa.
  ADD COLUMN IF NOT EXISTS active_order_points NUMERIC(10,2) CHECK (active_order_points > 0);

CREATE TABLE IF NOT EXISTS rank_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    rank        TEXT NOT NULL CHECK (length(trim(rank)) BETWEEN 1 AND 80),
    since       DATE NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, since)
);

ALTER TABLE rank_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rank_history FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON rank_history TO authenticated, service_role;

DROP POLICY IF EXISTS rank_history_policy ON rank_history;
CREATE POLICY rank_history_policy ON rank_history FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));
