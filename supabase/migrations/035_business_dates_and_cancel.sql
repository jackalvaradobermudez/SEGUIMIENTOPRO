-- ============================================================
-- SeguimientoPro — Migración 035: fechas del negocio y cancelación con abonos
-- 1. Cartera por edades y próximos cobros usan el día del negocio. CURRENT_DATE es UTC:
--    en Colombia, desde las 7 p. m. ya era "mañana".
-- 2. cancel_sale: cancela una venta y, si el dinero se devolvió, anula sus abonos en el mismo paso.
-- No cambia ningún dato guardado. Aplicar ANTES de publicar el código.
-- ============================================================

-- 1. VISTAS (mismas columnas que en la 016)
CREATE OR REPLACE VIEW v_aging_report WITH (security_invoker = true) AS
SELECT
    s.business_id,
    s.client_id,
    c.name AS client_name,
    c.phone AS client_phone,
    s.id AS sale_id,
    s.sale_number,
    s.sale_date,
    r.due_date,
    s.total_amount,
    s.paid_amount,
    r.balance::NUMERIC(15,2) AS balance,
    CASE WHEN r.due_date IS NOT NULL THEN d.today - r.due_date ELSE 0 END AS days_overdue,
    CASE
        WHEN r.due_date IS NULL OR r.due_date >= d.today THEN 'current'
        WHEN d.today - r.due_date <= 30 THEN '1_30'
        WHEN d.today - r.due_date <= 60 THEN '31_60'
        WHEN d.today - r.due_date <= 90 THEN '61_90'
        ELSE '90_plus'
    END AS aging_bucket,
    (SELECT ca.action_date FROM collection_actions ca WHERE ca.sale_id = s.id ORDER BY ca.action_date DESC LIMIT 1) AS last_collection_date,
    (SELECT ca.result FROM collection_actions ca WHERE ca.sale_id = s.id ORDER BY ca.action_date DESC LIMIT 1) AS last_collection_result,
    r.installment_number,
    r.installment_count
FROM v_receivables r
JOIN sales s ON s.id = r.sale_id
JOIN clients c ON s.client_id = c.id
JOIN businesses b ON b.id = s.business_id
CROSS JOIN LATERAL (SELECT (NOW() AT TIME ZONE b.timezone)::DATE AS today) d
WHERE c.deleted_at IS NULL;

CREATE OR REPLACE VIEW v_upcoming_collections WITH (security_invoker = true) AS
SELECT
    r.business_id, r.sale_id, r.sale_number,
    r.client_id, c.name AS client_name, c.phone AS client_phone,
    r.due_date, r.balance::NUMERIC(15,2) AS balance,
    r.due_date - d.today AS days_until_due,
    r.installment_number,
    r.installment_count
FROM v_receivables r
JOIN clients c ON r.client_id = c.id
JOIN businesses b ON b.id = r.business_id
CROSS JOIN LATERAL (SELECT (NOW() AT TIME ZONE b.timezone)::DATE AS today) d
WHERE r.due_date BETWEEN d.today AND d.today + 7
  AND c.deleted_at IS NULL
ORDER BY r.due_date ASC;

-- 2. CANCELAR UNA VENTA
-- p_refunded: TRUE si se devolvió lo abonado, FALSE si el negocio se queda con el dinero.
-- Es obligatorio cuando hay abonos: NULL significa que la pantalla no llegó a preguntarlo.
CREATE OR REPLACE FUNCTION cancel_sale(p_sale_id UUID, p_business_id UUID, p_refunded BOOLEAN DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale sales%ROWTYPE;
BEGIN
  -- Mismo bloqueo que check_payment (034): ningún abono entra mientras se cancela.
  SELECT * INTO v_sale FROM sales
  WHERE id = p_sale_id AND business_id = p_business_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND OR v_sale.status NOT IN ('pending', 'partial', 'overdue') THEN
    RAISE EXCEPTION 'cancel_not_allowed';
  END IF;

  IF v_sale.paid_amount > 0 THEN
    IF p_refunded IS NULL THEN
      RAISE EXCEPTION 'cancel_has_payments';
    END IF;
    IF p_refunded THEN
      UPDATE payments SET deleted_at = NOW() WHERE sale_id = p_sale_id AND deleted_at IS NULL;
    END IF;
  END IF;

  -- La migración 014 devuelve los productos al inventario al cambiar el estado.
  UPDATE sales SET status = 'cancelled' WHERE id = p_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION cancel_sale(UUID, UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION cancel_sale(UUID, UUID, BOOLEAN) TO authenticated, service_role;
