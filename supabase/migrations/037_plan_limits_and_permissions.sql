-- ============================================================
-- SeguimientoPro — Migración 037: el plan se decide en la base de datos
-- 1. Una sesión de usuario no puede cambiar su plan ni su vencimiento. Antes podía quitarle la fecha a un PRO.
-- 2. Una sesión de usuario no crea ni borra negocios: los crea el registro y los borra el servidor.
-- 3. Los topes del plan gratis se aplican también al escribir directo en la base.
-- 4. Las funciones de los triggers dejan de poderse llamar desde la API.
-- No cambia ningún dato guardado. Aplicar DESPUÉS de publicar el código: el anterior borra la cuenta con la sesión del usuario.
-- ============================================================

-- 1. PLAN Y VENCIMIENTO
-- auth.uid() es NULL para el servidor (service_role) y para el registro de cuentas.
CREATE OR REPLACE FUNCTION prevent_plan_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.plan <> 'free' OR NEW.plan_expires_at IS NOT NULL THEN
      RAISE EXCEPTION 'plan_change_not_allowed';
    END IF;
  ELSIF NEW.plan IS DISTINCT FROM OLD.plan OR NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at THEN
    RAISE EXCEPTION 'plan_change_not_allowed';
  END IF;
  RETURN NEW;
END;
$$;

-- 2. NEGOCIOS
-- Borrar y volver a crear el negocio serviría para empezar de cero los topes o la prueba.
REVOKE INSERT, DELETE, TRUNCATE ON businesses FROM anon, authenticated;

-- 3. TOPES DEL PLAN GRATIS
CREATE OR REPLACE FUNCTION is_pro_business(p_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM businesses
    WHERE id = p_business_id AND plan = 'pro' AND (plan_expires_at IS NULL OR plan_expires_at > NOW())
  );
$$;

REVOKE ALL ON FUNCTION is_pro_business(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_pro_business(UUID) TO authenticated, service_role;

-- El tope llega como argumento del trigger y debe coincidir con FREE_PLAN_LIMITS (src/lib/plan-limits.ts).
-- Los pedidos del catálogo público entran por el servidor y no se frenan: perder un pedido es peor.
CREATE OR REPLACE FUNCTION enforce_plan_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF auth.uid() IS NULL OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  -- Al editar solo cuenta recuperar algo eliminado o pasarlo a otro negocio.
  IF TG_OP = 'UPDATE' AND OLD.deleted_at IS NULL AND OLD.business_id = NEW.business_id THEN
    RETURN NEW;
  END IF;
  IF is_pro_business(NEW.business_id) THEN
    RETURN NEW;
  END IF;

  -- Dos altas a la vez no pueden ocupar el mismo cupo.
  PERFORM pg_advisory_xact_lock(hashtextextended('plan_limit:' || TG_TABLE_NAME || ':' || NEW.business_id::TEXT, 0));
  IF TG_TABLE_NAME = 'sales' THEN
    SELECT COUNT(*) INTO v_count
    FROM sales s JOIN businesses b ON b.id = s.business_id
    WHERE s.business_id = NEW.business_id AND s.deleted_at IS NULL
      AND s.sale_date >= DATE_TRUNC('month', NOW() AT TIME ZONE b.timezone)::DATE;
  ELSE
    EXECUTE format('SELECT COUNT(*) FROM %I WHERE business_id = $1 AND deleted_at IS NULL', TG_TABLE_NAME)
    INTO v_count USING NEW.business_id;
  END IF;

  IF v_count >= TG_ARGV[0]::INTEGER THEN
    RAISE EXCEPTION 'plan_limit_%', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_plan_limit ON clients;
CREATE TRIGGER trg_plan_limit BEFORE INSERT OR UPDATE OF deleted_at, business_id ON clients
  FOR EACH ROW EXECUTE FUNCTION enforce_plan_limit('20');
DROP TRIGGER IF EXISTS trg_plan_limit ON products;
CREATE TRIGGER trg_plan_limit BEFORE INSERT OR UPDATE OF deleted_at, business_id ON products
  FOR EACH ROW EXECUTE FUNCTION enforce_plan_limit('15');
DROP TRIGGER IF EXISTS trg_plan_limit ON sales;
CREATE TRIGGER trg_plan_limit BEFORE INSERT OR UPDATE OF deleted_at, business_id ON sales
  FOR EACH ROW EXECUTE FUNCTION enforce_plan_limit('30');

-- 4. FUNCIONES INTERNAS
-- Un trigger no necesita este permiso para dispararse.
REVOKE EXECUTE ON FUNCTION handle_new_user(), prevent_plan_escalation(), enforce_plan_limit(), sync_sale_next_due_date(),
  update_sale_on_payment(), update_sale_total(), update_stock_on_sale(), update_stock_on_sale_cancel()
  FROM PUBLIC, anon, authenticated;
ALTER FUNCTION set_updated_at() SET search_path = public;
ALTER FUNCTION update_sale_total() SET search_path = public;
