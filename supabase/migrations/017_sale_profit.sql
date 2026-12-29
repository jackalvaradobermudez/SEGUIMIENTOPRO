-- ============================================================
-- SeguimientoPro — Migración 017: ganancia por venta
-- 1. sale_items.unit_cost: el costo del producto copiado el día de la venta.
-- 2. v_sale_profit: ganancia de cada venta y cuánto de ella ya se cobró.
-- 3. fill_missing_sale_costs(): completa ventas anteriores con el costo actual.
-- Un costo vacío o en $0 significa "desconocido", nunca ganancia del 100 %.
-- El envío (migración 013) está dentro del total, pero no es ganancia: se suma al costo.
-- No cambia ventas, abonos ni existencias.
-- ============================================================

-- 1. COSTO AL MOMENTO DE VENDER
ALTER TABLE sale_items
  ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(15,2) CHECK (unit_cost > 0),
  ADD COLUMN IF NOT EXISTS cost_is_estimated BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION set_sale_item_cost()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.unit_cost IS NULL AND NEW.product_id IS NOT NULL THEN
    SELECT NULLIF(cost_price, 0) INTO NEW.unit_cost
    FROM products WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sale_item_cost ON sale_items;
CREATE TRIGGER trg_sale_item_cost
  BEFORE INSERT ON sale_items
  FOR EACH ROW EXECUTE FUNCTION set_sale_item_cost();

-- 2. GANANCIA POR VENTA
-- Los abonos cubren primero el costo; lo que entra después es ganancia cobrada.
-- Con algún costo desconocido, cost, profit y collected_profit quedan en NULL.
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
    s.total_amount,
    s.paid_amount,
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

REVOKE ALL ON v_sale_profit FROM anon;
GRANT SELECT ON v_sale_profit TO authenticated, service_role;

-- 3. COMPLETAR VENTAS ANTERIORES
-- Solo llena los vacíos, y los marca como estimados. RLS limita a las ventas propias.
CREATE OR REPLACE FUNCTION fill_missing_sale_costs(p_business_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE sale_items si
  SET unit_cost = p.cost_price, cost_is_estimated = TRUE
  FROM products p, sales s
  WHERE p.id = si.product_id
    AND s.id = si.sale_id
    AND s.business_id = p_business_id
    AND s.deleted_at IS NULL
    AND s.status <> 'cancelled'
    AND si.unit_cost IS NULL
    AND p.cost_price > 0;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION fill_missing_sale_costs(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION fill_missing_sale_costs(UUID) TO authenticated, service_role;
