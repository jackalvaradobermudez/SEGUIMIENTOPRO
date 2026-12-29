-- ============================================================
-- SeguimientoPro — Migración 021: autorización de contacto y recordatorios
-- 1. clients.consent_token: enlace propio de cada cliente para autorizar o retirar canales.
-- 2. contact_consents: historial de autorizaciones (Ley 2300 de 2023, art. 2).
--    Sin registro, el cliente no ha autorizado: nadie queda autorizado con esta migración.
-- 3. contact_reminders: cada recordatorio enviado y qué cobros incluyó.
-- 4. log_reminder(): registra un recordatorio sin repetirlo.
-- No cambia ventas, abonos ni gestiones anteriores.
-- ============================================================

-- 1. ENLACE DEL CLIENTE
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS consent_token UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_consent_token ON clients(consent_token);

-- 2. AUTORIZACIONES
-- Solo se agregan filas; vale la más reciente de cada canal.
CREATE TABLE IF NOT EXISTS contact_consents (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    client_id    UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    channel      TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
    granted      BOOLEAN NOT NULL,
    source       TEXT NOT NULL CHECK (source IN ('client_link', 'business')),
    -- Teléfono o correo y texto que el cliente vio al decidir.
    contact      TEXT,
    consent_text TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (source = 'client_link' OR NOT granted)
);

CREATE INDEX IF NOT EXISTS idx_contact_consents_latest ON contact_consents(client_id, channel, id DESC);
CREATE INDEX IF NOT EXISTS idx_contact_consents_business ON contact_consents(business_id);

ALTER TABLE contact_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON contact_consents FROM anon, authenticated;
GRANT SELECT, INSERT ON contact_consents TO authenticated, service_role;

DROP POLICY IF EXISTS contact_consents_select ON contact_consents;
CREATE POLICY contact_consents_select ON contact_consents FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- El negocio puede retirar una autorización, nunca darla en nombre del cliente.
DROP POLICY IF EXISTS contact_consents_insert ON contact_consents;
CREATE POLICY contact_consents_insert ON contact_consents FOR INSERT
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id AND c.business_id = contact_consents.business_id)
    AND source = 'business'
    AND NOT granted
  );

CREATE OR REPLACE VIEW v_client_consents WITH (security_invoker = true) AS
SELECT DISTINCT ON (client_id, channel)
  business_id, client_id, channel, granted, source, created_at
FROM contact_consents
ORDER BY client_id, channel, id DESC;

REVOKE ALL ON v_client_consents FROM anon;
GRANT SELECT ON v_client_consents TO authenticated, service_role;

-- 3. RECORDATORIOS ENVIADOS
CREATE TABLE IF NOT EXISTS contact_reminders (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    channel     TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
    -- Etapa, venta, cuota y vencimiento de cada cobro incluido.
    keys        TEXT[] NOT NULL CHECK (cardinality(keys) > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_reminders_client ON contact_reminders(client_id, created_at);
CREATE INDEX IF NOT EXISTS idx_contact_reminders_business ON contact_reminders(business_id);

ALTER TABLE contact_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON contact_reminders FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON contact_reminders TO authenticated, service_role;

DROP POLICY IF EXISTS contact_reminders_select ON contact_reminders;
CREATE POLICY contact_reminders_select ON contact_reminders FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS contact_reminders_insert ON contact_reminders;
CREATE POLICY contact_reminders_insert ON contact_reminders FOR INSERT
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id AND c.business_id = contact_reminders.business_id)
  );

-- "Deshacer" sirve para un mensaje que no se llegó a enviar, no para borrar historial.
DROP POLICY IF EXISTS contact_reminders_delete ON contact_reminders;
CREATE POLICY contact_reminders_delete ON contact_reminders FOR DELETE
  USING (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND channel = 'whatsapp'
    AND created_at > NOW() - INTERVAL '1 day'
  );

-- La gestión que deja en el historial de la venta; se va con el recordatorio al deshacerlo.
ALTER TABLE collection_actions
  ADD COLUMN IF NOT EXISTS reminder_id UUID REFERENCES contact_reminders(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_collection_actions_reminder ON collection_actions(reminder_id);

-- 4. REGISTRAR UN RECORDATORIO
-- Devuelve NULL si alguno de esos cobros ya se recordó en la misma etapa.
CREATE OR REPLACE FUNCTION log_reminder(
  p_business_id UUID,
  p_client_id   UUID,
  p_channel     TEXT,
  p_keys        TEXT[],
  p_sale_ids    UUID[],
  p_notes       TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  -- Dos toques seguidos no registran dos mensajes.
  PERFORM pg_advisory_xact_lock(hashtextextended('reminder:' || p_client_id::TEXT, 0));

  IF EXISTS (
    SELECT 1 FROM contact_reminders
    WHERE client_id = p_client_id AND channel = p_channel AND keys && p_keys
  ) THEN
    RETURN NULL;
  END IF;

  INSERT INTO contact_reminders (business_id, client_id, channel, keys)
  VALUES (p_business_id, p_client_id, p_channel, p_keys)
  RETURNING id INTO v_id;

  INSERT INTO collection_actions (sale_id, business_id, client_id, action_type, notes, reminder_id)
  SELECT s.id, p_business_id, p_client_id, p_channel::collection_type, p_notes, v_id
  FROM sales s
  WHERE s.id = ANY (p_sale_ids) AND s.business_id = p_business_id AND s.client_id = p_client_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION log_reminder(UUID, UUID, TEXT, TEXT[], UUID[], TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION log_reminder(UUID, UUID, TEXT, TEXT[], UUID[], TEXT) TO authenticated, service_role;
