-- ============================================================
-- Prueba gratis: 30 días de PRO al crear la cuenta, sin tarjeta.
-- La prueba es un plan 'pro' con vencimiento, así que los límites, la bajada
-- a Gratis y el pago funcionan igual. trial_ends_at solo sirve para mostrarla:
-- no da acceso a nada.
-- Va después de la 037, que impide cambiar el plan desde una sesión de usuario.
-- ============================================================

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION start_free_trial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- El registro crea el negocio sin sesión. Con sesión no hay prueba: evita repetirla creando otro negocio.
  IF auth.uid() IS NULL AND NEW.plan = 'free' THEN
    NEW.plan := 'pro';
    NEW.trial_ends_at := NOW() + INTERVAL '30 days';
    NEW.plan_expires_at := NEW.trial_ends_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_start_free_trial ON businesses;
CREATE TRIGGER trg_start_free_trial
  BEFORE INSERT ON businesses
  FOR EACH ROW EXECUTE FUNCTION start_free_trial();

-- Las cuentas gratis que ya existen también reciben sus 30 días, una sola vez.
UPDATE businesses
SET plan = 'pro',
    trial_ends_at = NOW() + INTERVAL '30 days',
    plan_expires_at = NOW() + INTERVAL '30 days'
WHERE plan = 'free' AND trial_ends_at IS NULL AND deleted_at IS NULL;
