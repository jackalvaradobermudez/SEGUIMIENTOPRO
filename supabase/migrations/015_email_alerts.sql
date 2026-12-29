-- ============================================================
-- SeguimientoPro — Migración 015: alertas por correo
-- 1. Preferencias por negocio. Apagadas hasta que cada dueño las active.
-- 2. email_log: qué se envió, para no repetir correos.
-- ============================================================

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS email_client_alerts  BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS email_weekly_summary BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS email_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    dedupe_key  TEXT NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_log_business ON email_log(business_id, created_at);

ALTER TABLE email_log ENABLE ROW LEVEL SECURITY;

-- El dueño puede consultar; solo el servidor (service_role) escribe.
REVOKE ALL ON email_log FROM anon, authenticated;
GRANT SELECT ON email_log TO authenticated;
GRANT SELECT, INSERT, DELETE ON email_log TO service_role;

DROP POLICY IF EXISTS email_log_select ON email_log;
CREATE POLICY email_log_select ON email_log FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));
