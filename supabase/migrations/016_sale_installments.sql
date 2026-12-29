-- ============================================================
-- SeguimientoPro — Migración 016: cuotas con fecha y monto
-- 1. Tabla sale_installments: el plan de pagos de cada venta.
-- 2. sales.due_date apunta siempre a la próxima cuota sin cubrir.
-- 3. v_receivables: saldos por cobrar, una fila por cuota (o por venta sin plan).
-- 4. Próximos cobros y cartera por edades se calculan por cuota.
-- Las ventas existentes no cambian: sin plan, siguen con su fecha única.
-- ============================================================

-- 1. PLAN DE CUOTAS
CREATE TABLE IF NOT EXISTS sale_installments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id     UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    number      INTEGER NOT NULL CHECK (number > 0),
    due_date    DATE NOT NULL,
    amount      NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (sale_id, number)
);

ALTER TABLE sale_installments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sale_installments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON sale_installments TO authenticated, service_role;

DROP POLICY IF EXISTS sale_installments_policy ON sale_installments;
CREATE POLICY sale_installments_policy ON sale_installments FOR ALL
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
  );

-- 2. PRÓXIMO VENCIMIENTO
-- Los abonos cubren las cuotas en orden. Con todo pagado queda la última fecha.
CREATE OR REPLACE FUNCTION sync_sale_next_due_date()
RETURNS TRIGGER AS $$
DECLARE
    v_next DATE;
BEGIN
    SELECT COALESCE(
        MIN(due_date) FILTER (WHERE accumulated > NEW.paid_amount),
        MAX(due_date)
    ) INTO v_next
    FROM (
        SELECT due_date, SUM(amount) OVER (ORDER BY number) AS accumulated
        FROM sale_installments
        WHERE sale_id = NEW.id
    ) plan;

    IF v_next IS NOT NULL THEN
        NEW.due_date = v_next;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_sale_next_due_date ON sales;
CREATE TRIGGER trg_sale_next_due_date
    BEFORE UPDATE OF paid_amount ON sales
    FOR EACH ROW EXECUTE FUNCTION sync_sale_next_due_date();

-- 3. SALDOS POR COBRAR
CREATE OR REPLACE VIEW v_receivables WITH (security_invoker = true) AS
SELECT
    s.business_id, s.id AS sale_id, s.sale_number, s.client_id,
    i.number AS installment_number,
    i.total_count AS installment_count,
    COALESCE(i.due_date, s.due_date) AS due_date,
    CASE
        WHEN i.number IS NULL THEN s.balance
        ELSE LEAST(i.amount, i.accumulated - s.paid_amount)
    END AS balance
FROM sales s
LEFT JOIN (
    SELECT
        sale_id, number, due_date, amount,
        SUM(amount) OVER (PARTITION BY sale_id ORDER BY number) AS accumulated,
        (COUNT(*) OVER (PARTITION BY sale_id))::INTEGER AS total_count
    FROM sale_installments
) i ON i.sale_id = s.id
WHERE s.status IN ('pending', 'partial', 'overdue')
  AND s.deleted_at IS NULL
  AND s.balance > 0
  AND (i.number IS NULL OR i.accumulated > s.paid_amount);

REVOKE ALL ON v_receivables FROM anon;
GRANT SELECT ON v_receivables TO authenticated, service_role;

-- 4. VISTAS EXISTENTES, AHORA POR CUOTA (mismas columnas + número de cuota)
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
    CASE WHEN r.due_date IS NOT NULL THEN CURRENT_DATE - r.due_date ELSE 0 END AS days_overdue,
    CASE
        WHEN r.due_date IS NULL OR r.due_date >= CURRENT_DATE THEN 'current'
        WHEN CURRENT_DATE - r.due_date BETWEEN 1 AND 30 THEN '1_30'
        WHEN CURRENT_DATE - r.due_date BETWEEN 31 AND 60 THEN '31_60'
        WHEN CURRENT_DATE - r.due_date BETWEEN 61 AND 90 THEN '61_90'
        WHEN CURRENT_DATE - r.due_date > 90 THEN '90_plus'
    END AS aging_bucket,
    (SELECT ca.action_date FROM collection_actions ca WHERE ca.sale_id = s.id ORDER BY ca.action_date DESC LIMIT 1) AS last_collection_date,
    (SELECT ca.result FROM collection_actions ca WHERE ca.sale_id = s.id ORDER BY ca.action_date DESC LIMIT 1) AS last_collection_result,
    r.installment_number,
    r.installment_count
FROM v_receivables r
JOIN sales s ON s.id = r.sale_id
JOIN clients c ON s.client_id = c.id
WHERE c.deleted_at IS NULL;

CREATE OR REPLACE VIEW v_upcoming_collections WITH (security_invoker = true) AS
SELECT
    r.business_id, r.sale_id, r.sale_number,
    r.client_id, c.name AS client_name, c.phone AS client_phone,
    r.due_date, r.balance::NUMERIC(15,2) AS balance,
    r.due_date - CURRENT_DATE AS days_until_due,
    r.installment_number,
    r.installment_count
FROM v_receivables r
JOIN clients c ON r.client_id = c.id
WHERE r.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
  AND c.deleted_at IS NULL
ORDER BY r.due_date ASC;
