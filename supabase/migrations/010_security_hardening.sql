-- ============================================================
-- SeguimientoPro — Hardening de seguridad (P0)
-- Corrige vulnerabilidades críticas detectadas en auditoría:
--   1. Vistas SQL que eludían RLS (sin security_invoker)
--   2. Escritura cross-tenant vía triggers SECURITY DEFINER
--   3. Escalada de plan PRO sin pagar
--   4. Trigger de creación de negocio no versionado
--   + Refuerzos: RPC con fuga de datos, payment_transactions escribible
-- ============================================================

-- ============================================================
-- 1. VISTAS: aplicar security_invoker para que respeten RLS
--    (antes corrían con privilegios del dueño y filtraban PII
--     de TODOS los negocios a cualquier cliente anon/authenticated)
-- ============================================================
ALTER VIEW v_aging_report         SET (security_invoker = true);
ALTER VIEW v_portfolio_summary    SET (security_invoker = true);
ALTER VIEW v_upcoming_collections SET (security_invoker = true);
ALTER VIEW v_upcoming_birthdays   SET (security_invoker = true);
ALTER VIEW v_low_stock_products   SET (security_invoker = true);

-- Defensa en profundidad: anon no necesita leer las vistas.
REVOKE SELECT ON v_aging_report         FROM anon;
REVOKE SELECT ON v_portfolio_summary    FROM anon;
REVOKE SELECT ON v_upcoming_collections FROM anon;
REVOKE SELECT ON v_upcoming_birthdays   FROM anon;
REVOKE SELECT ON v_low_stock_products   FROM anon;

-- ============================================================
-- 2. RLS: cerrar escritura cross-tenant
--    Las policies solo validaban business_id (controlable por el
--    usuario). Añadimos WITH CHECK para exigir que el registro
--    relacionado (sale_id / client_id / product_id) pertenezca
--    al MISMO negocio del usuario autenticado.
-- ============================================================

-- payments: sale_id debe ser del propio negocio
DROP POLICY IF EXISTS payments_policy ON payments;
CREATE POLICY payments_policy ON payments FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND sale_id IN (
      SELECT s.id FROM sales s
      JOIN businesses b ON s.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
  );

-- sale_items: sale_id del propio negocio y product_id (si existe) del propio negocio
DROP POLICY IF EXISTS sale_items_policy ON sale_items;
CREATE POLICY sale_items_policy ON sale_items FOR ALL
  USING (
    sale_id IN (
      SELECT s.id FROM sales s
      JOIN businesses b ON s.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    sale_id IN (
      SELECT s.id FROM sales s
      JOIN businesses b ON s.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
    AND (
      product_id IS NULL OR product_id IN (
        SELECT p.id FROM products p
        JOIN businesses b ON p.business_id = b.id
        WHERE b.user_id = auth.uid()
      )
    )
  );

-- collection_actions: sale_id y client_id del propio negocio
DROP POLICY IF EXISTS collection_actions_policy ON collection_actions;
CREATE POLICY collection_actions_policy ON collection_actions FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND sale_id IN (
      SELECT s.id FROM sales s
      JOIN businesses b ON s.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
    AND client_id IN (
      SELECT c.id FROM clients c
      JOIN businesses b ON c.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
  );

-- reminders: client_id y sale_id (si existen) del propio negocio
DROP POLICY IF EXISTS reminders_policy ON reminders;
CREATE POLICY reminders_policy ON reminders FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND (
      client_id IS NULL OR client_id IN (
        SELECT c.id FROM clients c
        JOIN businesses b ON c.business_id = b.id
        WHERE b.user_id = auth.uid()
      )
    )
    AND (
      sale_id IS NULL OR sale_id IN (
        SELECT s.id FROM sales s
        JOIN businesses b ON s.business_id = b.id
        WHERE b.user_id = auth.uid()
      )
    )
  );

-- ============================================================
-- 3. TRIGGERS SECURITY DEFINER: fijar search_path
--    (mismo bug que se corrigió en 005 para handle_new_user)
-- ============================================================
ALTER FUNCTION update_sale_on_payment() SET search_path = public;
ALTER FUNCTION update_sale_total()      SET search_path = public;
ALTER FUNCTION update_stock_on_sale()   SET search_path = public;

-- ============================================================
-- 4. ANTI-ESCALADA DE PLAN PRO
--    (a) Revocar escritura de columnas de facturación al rol authenticated
--    (b) Trigger de respaldo que bloquea escalada manual vía sesión de usuario
-- ============================================================
REVOKE UPDATE (plan, plan_expires_at) ON businesses FROM authenticated;

CREATE OR REPLACE FUNCTION prevent_plan_escalation()
RETURNS TRIGGER AS $$
BEGIN
  -- auth.uid() es NULL para service_role (webhook de pagos) y postgres.
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.plan = 'pro' THEN
        RAISE EXCEPTION 'No puedes activar el plan PRO manualmente';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      -- Bloquear activación manual del plan PRO
      IF NEW.plan = 'pro' AND OLD.plan IS DISTINCT FROM 'pro' THEN
        RAISE EXCEPTION 'No puedes activar el plan PRO manualmente';
      END IF;
      -- Bloquear extensión manual de la vigencia del plan
      IF NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at
         AND NEW.plan_expires_at IS NOT NULL
         AND (OLD.plan_expires_at IS NULL OR NEW.plan_expires_at > OLD.plan_expires_at) THEN
        RAISE EXCEPTION 'No puedes extender la vigencia del plan manualmente';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_plan_escalation ON businesses;
CREATE TRIGGER trg_prevent_plan_escalation
  BEFORE INSERT OR UPDATE ON businesses
  FOR EACH ROW EXECUTE FUNCTION prevent_plan_escalation();

-- ============================================================
-- 5. TRIGGER DE CREACIÓN DE NEGOCIO (versionado)
--    handle_new_user() ya existía pero NUNCA se creó el trigger
--    sobre auth.users, por lo que en un db reset el onboarding
--    se rompía. Ahora queda reproducible.
-- ============================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 6. RPC: count_clients_with_recent_action filtraba datos de
--    cualquier negocio. Se vuelve SECURITY INVOKER (respeta RLS).
-- ============================================================
CREATE OR REPLACE FUNCTION count_clients_with_recent_action(
  p_business_id UUID,
  p_days INTEGER DEFAULT 7
) RETURNS INTEGER
LANGUAGE sql SECURITY INVOKER
SET search_path = 'public'
AS $$
  SELECT COUNT(DISTINCT ca.client_id)::INTEGER
  FROM collection_actions ca
  JOIN sales s ON ca.sale_id = s.id
  WHERE ca.business_id = p_business_id
    AND ca.action_date >= NOW() - (p_days || ' days')::INTERVAL
    AND s.balance > 0
    AND s.deleted_at IS NULL;
$$;

-- ============================================================
-- 7. PAYMENT_TRANSACTIONS: el usuario solo puede CREAR un pago
--    en estado 'pending'. Solo service_role (webhook) actualiza.
-- ============================================================
DROP POLICY IF EXISTS payment_transactions_policy ON payment_transactions;

CREATE POLICY payment_transactions_select ON payment_transactions FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

CREATE POLICY payment_transactions_insert ON payment_transactions FOR INSERT
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND status = 'pending'
    AND plan = 'pro'
  );

REVOKE UPDATE, DELETE ON payment_transactions FROM authenticated;
