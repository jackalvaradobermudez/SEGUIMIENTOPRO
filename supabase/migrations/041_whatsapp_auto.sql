-- ============================================================
-- SeguimientoPro — Migración 041: WhatsApp automático
-- 1. whatsapp_senders: número de la API oficial de cada negocio. Sin fila, el negocio no envía nada solo.
-- 2. contact_reminders: envío automático, estado que reporta WhatsApp y aviso de "Ya pagué".
-- 3. contact_consents: el cliente también puede retirar su autorización respondiendo el mensaje.
-- 4. log_reminder(): un mensaje que WhatsApp no entregó se puede volver a enviar.
-- No activa ningún envío ni cambia ventas, abonos o autorizaciones.
-- ============================================================

-- 1. NÚMERO DE CADA NEGOCIO
CREATE TABLE IF NOT EXISTS whatsapp_senders (
    business_id     UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
    phone_number_id TEXT NOT NULL UNIQUE,
    -- Número donde atiende una persona: el de la API no tiene quien lea.
    contact_phone   TEXT NOT NULL,
    enabled         BOOLEAN NOT NULL DEFAULT FALSE,
    -- El sistema se detiene solo cuando Meta rechaza la cuenta, la plantilla o el pago.
    paused_at       TIMESTAMPTZ,
    paused_reason   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE whatsapp_senders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON whatsapp_senders FROM anon, authenticated;
-- El número lo conecta el administrador; el negocio solo lo enciende o lo apaga.
GRANT SELECT, UPDATE (enabled, paused_at, paused_reason) ON whatsapp_senders TO authenticated;
GRANT ALL ON whatsapp_senders TO service_role;

DROP POLICY IF EXISTS whatsapp_senders_select ON whatsapp_senders;
CREATE POLICY whatsapp_senders_select ON whatsapp_senders FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS whatsapp_senders_update ON whatsapp_senders;
CREATE POLICY whatsapp_senders_update ON whatsapp_senders FOR UPDATE
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- 2. ESTADO DE CADA RECORDATORIO
ALTER TABLE contact_reminders
  ADD COLUMN IF NOT EXISTS automatic            BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS to_phone             TEXT,
  ADD COLUMN IF NOT EXISTS message_id           TEXT,
  ADD COLUMN IF NOT EXISTS status               TEXT NOT NULL DEFAULT 'logged'
    CHECK (status IN ('logged', 'sent', 'delivered', 'read', 'failed')),
  ADD COLUMN IF NOT EXISTS error_code           INTEGER,
  ADD COLUMN IF NOT EXISTS auto_replied_at      TIMESTAMPTZ,
  -- El cliente dijo que ya pagó; se cierra cuando el negocio lo revisa.
  ADD COLUMN IF NOT EXISTS paid_claimed_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS paid_claim_closed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_contact_reminders_to_phone
  ON contact_reminders(business_id, to_phone, created_at DESC) WHERE automatic;

GRANT UPDATE (paid_claim_closed_at) ON contact_reminders TO authenticated;
GRANT UPDATE ON contact_reminders TO service_role;

DROP POLICY IF EXISTS contact_reminders_update ON contact_reminders;
CREATE POLICY contact_reminders_update ON contact_reminders FOR UPDATE
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- Un mensaje automático sí salió: no se puede deshacer.
DROP POLICY IF EXISTS contact_reminders_delete ON contact_reminders;
CREATE POLICY contact_reminders_delete ON contact_reminders FOR DELETE
  USING (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND channel = 'whatsapp'
    AND NOT automatic
    AND created_at > NOW() - INTERVAL '1 day'
  );

-- 3. RETIRO DESDE EL MENSAJE
ALTER TABLE contact_consents DROP CONSTRAINT IF EXISTS contact_consents_source_check;
ALTER TABLE contact_consents ADD CONSTRAINT contact_consents_source_check
  CHECK (source IN ('client_link', 'business', 'whatsapp_reply'));

-- 4. REGISTRAR UN RECORDATORIO
-- Devuelve NULL si alguno de esos cobros ya se recordó en la misma etapa y el mensaje no falló.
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
      AND status <> 'failed'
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
