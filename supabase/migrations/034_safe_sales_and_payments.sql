-- ============================================================
-- SeguimientoPro — Migración 034: ventas y abonos sin datos a medias
-- 1. create_sale: guarda la venta, sus productos, sus cuotas y su pago en un solo paso.
-- 2. Un abono no puede superar el saldo ni entrar en una venta cancelada.
-- No cambia ningún dato guardado. Aplicar ANTES de publicar el código.
-- ============================================================

-- 1. REGISTRAR UNA VENTA
-- Si algo falla no queda nada a medias. Repetir la llamada con el mismo id devuelve la misma venta.
-- p_items: [{product_id, description, quantity, unit_price}]
-- p_installments: [{number, due_date, amount}]. Vacío si no se divide en cuotas.
CREATE OR REPLACE FUNCTION create_sale(
  p_sale_id        UUID,
  p_business_id    UUID,
  p_client_id      UUID,
  p_sale_date      DATE,
  p_sale_type      sale_type,
  p_due_date       DATE,
  p_discount       NUMERIC,
  p_shipping_cost  NUMERIC,
  p_payment_method payment_method_type,
  p_notes          TEXT,
  p_items          JSONB,
  p_installments   JSONB DEFAULT '[]'
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_total   NUMERIC;
  v_planned NUMERIC;
  v_count   INTEGER := jsonb_array_length(p_installments);
BEGIN
  -- Un doble envío espera aquí y encuentra la venta ya guardada.
  PERFORM pg_advisory_xact_lock(hashtextextended('sales:' || p_sale_id::TEXT, 0));
  IF EXISTS (SELECT 1 FROM sales WHERE id = p_sale_id AND business_id = p_business_id) THEN
    RETURN p_sale_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM clients WHERE id = p_client_id AND business_id = p_business_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'sale_client_missing';
  END IF;

  INSERT INTO sales (
    id, business_id, client_id, sale_date, sale_type, due_date, installments,
    discount, shipping_cost, payment_method, notes
  ) VALUES (
    p_sale_id, p_business_id, p_client_id, p_sale_date, p_sale_type, p_due_date, GREATEST(v_count, 1),
    p_discount, p_shipping_cost, p_payment_method, p_notes
  );

  -- Los triggers de sale_items calculan el total, descuentan existencias y copian el costo.
  INSERT INTO sale_items (sale_id, product_id, description, quantity, unit_price)
  SELECT p_sale_id, (e.item->>'product_id')::UUID, e.item->>'description',
         (e.item->>'quantity')::NUMERIC, (e.item->>'unit_price')::NUMERIC
  FROM jsonb_array_elements(p_items) WITH ORDINALITY AS e(item, n)
  ORDER BY e.n;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sale_without_items';
  END IF;

  SELECT total_amount INTO v_total FROM sales WHERE id = p_sale_id;
  IF v_total < 0 THEN
    RAISE EXCEPTION 'sale_negative_total';
  END IF;

  IF v_count > 0 THEN
    SELECT SUM((i->>'amount')::NUMERIC) INTO v_planned FROM jsonb_array_elements(p_installments) i;
    IF v_planned IS DISTINCT FROM v_total THEN
      RAISE EXCEPTION 'sale_plan_mismatch';
    END IF;
    INSERT INTO sale_installments (sale_id, number, due_date, amount)
    SELECT p_sale_id, (i->>'number')::INTEGER, (i->>'due_date')::DATE, (i->>'amount')::NUMERIC
    FROM jsonb_array_elements(p_installments) i;
  END IF;

  IF p_sale_type = 'cash' AND v_total > 0 THEN
    INSERT INTO payments (sale_id, business_id, amount, payment_date, payment_method)
    VALUES (p_sale_id, p_business_id, v_total, p_sale_date, p_payment_method);
  ELSIF p_sale_type = 'cash' THEN
    -- Un obsequio no tiene nada que cobrar.
    UPDATE sales SET status = 'paid' WHERE id = p_sale_id;
  END IF;

  RETURN p_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION create_sale(UUID, UUID, UUID, DATE, sale_type, DATE, NUMERIC, NUMERIC, payment_method_type, TEXT, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION create_sale(UUID, UUID, UUID, DATE, sale_type, DATE, NUMERIC, NUMERIC, payment_method_type, TEXT, JSONB, JSONB) TO authenticated, service_role;

-- 2. LÍMITE DE LOS ABONOS
-- Bloquear la venta hace que dos abonos simultáneos se revisen uno después del otro.
CREATE OR REPLACE FUNCTION check_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale sales%ROWTYPE;
BEGIN
  SELECT * INTO v_sale FROM sales
  WHERE id = NEW.sale_id AND business_id = NEW.business_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment_sale_missing';
  END IF;
  IF v_sale.status = 'cancelled' THEN
    RAISE EXCEPTION 'payment_sale_cancelled';
  END IF;
  IF NEW.amount > v_sale.total_amount - v_sale.paid_amount THEN
    RAISE EXCEPTION 'payment_exceeds_balance';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_check ON payments;
CREATE TRIGGER trg_payment_check
  BEFORE INSERT ON payments
  FOR EACH ROW EXECUTE FUNCTION check_payment();
