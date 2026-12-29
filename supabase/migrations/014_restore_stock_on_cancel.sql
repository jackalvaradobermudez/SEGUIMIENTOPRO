-- ============================================================
-- SeguimientoPro — Migración 014: cancelar una venta devuelve el inventario
-- 1. Al pasar una venta a 'cancelled', sus productos vuelven al stock.
-- 2. Un cambio de abonos ya no "revive" una venta cancelada.
-- No ajusta ventas canceladas antes de esta migración.
-- ============================================================

-- 1. INVENTARIO
-- Se ejecuta solo cuando el estado cruza hacia o desde 'cancelled', así que
-- cancelar dos veces no duplica la devolución.
CREATE OR REPLACE FUNCTION update_stock_on_sale_cancel()
RETURNS TRIGGER AS $$
DECLARE
    v_sign INTEGER := CASE WHEN NEW.status = 'cancelled' THEN 1 ELSE -1 END;
BEGIN
    UPDATE products p SET
        stock = p.stock + v_sign * i.quantity,
        updated_at = NOW()
    FROM (
        SELECT product_id, SUM(quantity) AS quantity
        FROM sale_items
        WHERE sale_id = NEW.id AND product_id IS NOT NULL
        GROUP BY product_id
    ) i
    WHERE p.id = i.product_id AND p.track_stock = TRUE;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_stock_on_sale_cancel ON sales;
CREATE TRIGGER trg_stock_on_sale_cancel
    AFTER UPDATE OF status ON sales
    FOR EACH ROW
    WHEN ((OLD.status = 'cancelled') IS DISTINCT FROM (NEW.status = 'cancelled'))
    EXECUTE FUNCTION update_stock_on_sale_cancel();

-- 2. ABONOS: igual que en 001, pero conserva 'cancelled' y convierte el
-- resultado a sale_status. Sin esa conversión PostgreSQL rechaza el UPDATE
-- ("column status is of type sale_status but expression is of type text").
CREATE OR REPLACE FUNCTION update_sale_on_payment()
RETURNS TRIGGER AS $$
DECLARE
    v_total    NUMERIC(15,2);
    v_paid     NUMERIC(15,2);
    v_due_date DATE;
BEGIN
    SELECT total_amount, due_date INTO v_total, v_due_date
    FROM sales WHERE id = COALESCE(NEW.sale_id, OLD.sale_id);

    SELECT COALESCE(SUM(amount), 0) INTO v_paid
    FROM payments
    WHERE sale_id = COALESCE(NEW.sale_id, OLD.sale_id)
      AND deleted_at IS NULL;

    UPDATE sales SET
        paid_amount = v_paid,
        status = (CASE
            WHEN status = 'cancelled' THEN 'cancelled'
            WHEN v_paid >= v_total THEN 'paid'
            WHEN v_paid > 0 THEN 'partial'
            WHEN v_due_date IS NOT NULL AND v_due_date < CURRENT_DATE THEN 'overdue'
            ELSE 'pending'
        END)::sale_status,
        updated_at = NOW()
    WHERE id = COALESCE(NEW.sale_id, OLD.sale_id);

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
