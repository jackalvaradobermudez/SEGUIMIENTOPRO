-- ============================================================
-- SeguimientoPro — Migración 032: saldo anterior del cliente
-- 1. clients.opening_balance: lo que el cliente ya debía antes de usar el sistema.
-- 2. sales.previous_balance: la parte de ese saldo que se sumó a una venta.
--    sales.new_sale_amount: el total sin saldo anterior, lo que de verdad se vendió.
-- 3. v_client_previous_balance: cuánto queda sin sumar a ninguna venta. Se calcula,
--    no se guarda: al cancelar una venta, lo que faltaba por pagar vuelve al cliente.
-- 4. set_client_previous_balance(): registra o corrige ese saldo.
-- 5. La ganancia y el total vendido no cuentan el saldo anterior.
-- Las ventas y los clientes existentes quedan igual, con saldo anterior en 0.
-- No depende del código: se debe aplicar antes de publicarlo.
-- ============================================================

-- 1. CLIENTES
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (opening_balance >= 0),
  ADD COLUMN IF NOT EXISTS opening_balance_note TEXT;

-- 2. VENTAS
ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS previous_balance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (previous_balance >= 0);
ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS new_sale_amount NUMERIC(15,2) GENERATED ALWAYS AS (total_amount - previous_balance) STORED;

CREATE INDEX IF NOT EXISTS idx_sales_previous_balance ON sales(client_id) WHERE previous_balance > 0;

-- Igual que en 013, más el saldo anterior.
CREATE OR REPLACE FUNCTION update_sale_total()
RETURNS TRIGGER AS $$
DECLARE
    v_sale_id  UUID := COALESCE(NEW.sale_id, OLD.sale_id);
    v_subtotal NUMERIC(15,2);
BEGIN
    SELECT COALESCE(SUM(quantity * unit_price), 0) INTO v_subtotal
    FROM sale_items WHERE sale_id = v_sale_id;

    UPDATE sales SET
        subtotal = v_subtotal,
        total_amount = v_subtotal - COALESCE(discount, 0) + COALESCE(shipping_cost, 0) + previous_balance,
        updated_at = NOW()
    WHERE id = v_sale_id;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. SALDO SIN SUMAR A UNA VENTA
-- Los abonos cubren primero el saldo anterior. Por eso una venta cancelada solo
-- conserva la parte de ese saldo que alcanzó a pagarse.
CREATE OR REPLACE VIEW v_client_previous_balance WITH (security_invoker = true) AS
SELECT
  c.id AS client_id,
  c.business_id,
  c.name AS client_name,
  c.opening_balance_note AS note,
  COALESCE(u.used, 0)::NUMERIC(15,2) AS used,
  GREATEST(c.opening_balance - COALESCE(u.used, 0), 0)::NUMERIC(15,2) AS pending
FROM clients c
LEFT JOIN (
  SELECT
    client_id,
    SUM(CASE
      WHEN status = 'cancelled' OR deleted_at IS NOT NULL THEN LEAST(paid_amount, previous_balance)
      ELSE previous_balance
    END) AS used
  FROM sales
  WHERE previous_balance > 0
  GROUP BY client_id
) u ON u.client_id = c.id
WHERE c.deleted_at IS NULL AND c.opening_balance > 0;

REVOKE ALL ON v_client_previous_balance FROM anon;
GRANT SELECT ON v_client_previous_balance TO authenticated, service_role;

-- Una venta no puede llevarse más saldo del que el cliente tiene, ni dos ventas el mismo.
CREATE OR REPLACE FUNCTION take_previous_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_pending NUMERIC;
BEGIN
  PERFORM 1 FROM clients WHERE id = NEW.client_id FOR UPDATE;

  SELECT pending INTO v_pending
  FROM v_client_previous_balance
  WHERE client_id = NEW.client_id AND business_id = NEW.business_id;

  IF NEW.previous_balance > COALESCE(v_pending, 0) THEN
    RAISE EXCEPTION 'previous_balance_changed';
  END IF;

  -- Sin productos no se ejecuta update_sale_total(): el total es el saldo mismo.
  NEW.total_amount = NEW.previous_balance + COALESCE(NEW.shipping_cost, 0) - COALESCE(NEW.discount, 0);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_take_previous_balance ON sales;
CREATE TRIGGER trg_take_previous_balance
  BEFORE INSERT ON sales
  FOR EACH ROW
  WHEN (NEW.previous_balance > 0)
  EXECUTE FUNCTION take_previous_balance();

-- 4. REGISTRAR O CORREGIR EL SALDO
-- p_pending es lo que el cliente debe hoy fuera del sistema; lo ya sumado a ventas no cambia.
CREATE OR REPLACE FUNCTION set_client_previous_balance(
  p_client_id UUID,
  p_pending   NUMERIC,
  p_note      TEXT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_used NUMERIC;
BEGIN
  PERFORM 1 FROM clients WHERE id = p_client_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'client_not_found';
  END IF;

  SELECT used INTO v_used FROM v_client_previous_balance WHERE client_id = p_client_id;

  UPDATE clients
  SET opening_balance = COALESCE(v_used, 0) + p_pending, opening_balance_note = p_note
  WHERE id = p_client_id;
END;
$$;

REVOKE ALL ON FUNCTION set_client_previous_balance(UUID, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_client_previous_balance(UUID, NUMERIC, TEXT) TO authenticated, service_role;

-- 5. GANANCIA Y TOTAL VENDIDO SIN SALDO ANTERIOR
-- Igual que en 017, pero total_amount y paid_amount son solo los de la venta nueva.
CREATE OR REPLACE VIEW v_sale_profit WITH (security_invoker = true) AS
WITH costs AS (
  SELECT
    si.sale_id,
    ROUND(SUM(si.quantity * si.unit_cost), 2) AS known_cost,
    COUNT(*) FILTER (WHERE si.unit_cost IS NULL)::INTEGER AS missing_cost_items,
    COUNT(*) FILTER (WHERE si.unit_cost IS NULL AND p.cost_price > 0)::INTEGER AS fillable_cost_items,
    BOOL_OR(si.cost_is_estimated) AS is_estimated
  FROM sale_items si
  LEFT JOIN products p ON p.id = si.product_id
  GROUP BY si.sale_id
), totals AS (
  SELECT
    s.id AS sale_id,
    s.business_id,
    s.sale_date,
    s.new_sale_amount AS total_amount,
    GREATEST(s.paid_amount - s.previous_balance, 0)::NUMERIC(15,2) AS paid_amount,
    s.shipping_cost,
    c.missing_cost_items,
    c.fillable_cost_items,
    c.is_estimated,
    CASE WHEN c.missing_cost_items = 0 THEN c.known_cost + s.shipping_cost END AS cost
  FROM sales s
  JOIN costs c ON c.sale_id = s.id
  WHERE s.deleted_at IS NULL AND s.status <> 'cancelled'
)
SELECT
  sale_id,
  business_id,
  sale_date,
  total_amount,
  paid_amount,
  missing_cost_items,
  fillable_cost_items,
  is_estimated,
  shipping_cost,
  cost,
  total_amount - cost AS profit,
  CASE
    WHEN cost IS NULL THEN NULL
    -- Una pérdida se reconoce completa desde el día de la venta.
    WHEN total_amount <= cost THEN total_amount - cost
    ELSE GREATEST(LEAST(paid_amount, total_amount) - cost, 0)
  END AS collected_profit
FROM totals;

-- Igual que en 001 y 010; solo cambia total_sold.
CREATE OR REPLACE VIEW v_portfolio_summary WITH (security_invoker = true) AS
SELECT
    s.business_id,
    COUNT(DISTINCT s.client_id) AS clients_with_debt,
    COUNT(s.id) AS open_sales,
    COALESCE(SUM(s.new_sale_amount), 0) AS total_sold,
    COALESCE(SUM(s.paid_amount), 0) AS total_collected,
    COALESCE(SUM(s.balance), 0) AS total_pending,
    COALESCE(SUM(CASE WHEN s.status = 'overdue' THEN s.balance ELSE 0 END), 0) AS total_overdue,
    COALESCE(SUM(CASE WHEN s.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7 THEN s.balance ELSE 0 END), 0) AS due_next_7_days
FROM sales s
WHERE s.deleted_at IS NULL AND s.status != 'cancelled'
GROUP BY s.business_id;
