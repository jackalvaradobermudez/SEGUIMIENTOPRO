-- ============================================================
-- SeguimientoPro — Grupos de clientes
-- 010_client_groups.sql
-- Agrega: tabla client_groups, group_id en clients,
--         shipping_cost en sales, total con envío en trigger
-- ============================================================

CREATE TABLE IF NOT EXISTS client_groups (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id         UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name                TEXT NOT NULL,
    discount_percent    NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
    credit_days         INTEGER NOT NULL DEFAULT 0 CHECK (credit_days >= 0),
    shipping_cost       NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

ALTER TABLE clients ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES client_groups(id) ON DELETE SET NULL;

ALTER TABLE sales ADD COLUMN IF NOT EXISTS shipping_cost NUMERIC(15,2) NOT NULL DEFAULT 0;

-- Total de venta ahora incluye el envío
CREATE OR REPLACE FUNCTION update_sale_total()
RETURNS TRIGGER AS $$
DECLARE
    v_subtotal  NUMERIC(15,2);
    v_discount  NUMERIC(15,2);
    v_shipping  NUMERIC(15,2);
BEGIN
    SELECT COALESCE(SUM(quantity * unit_price), 0) INTO v_subtotal
    FROM sale_items WHERE sale_id = COALESCE(NEW.sale_id, OLD.sale_id);

    SELECT discount, shipping_cost INTO v_discount, v_shipping
    FROM sales WHERE id = COALESCE(NEW.sale_id, OLD.sale_id);

    UPDATE sales SET
        subtotal = v_subtotal,
        total_amount = v_subtotal - COALESCE(v_discount, 0) + COALESCE(v_shipping, 0),
        updated_at = NOW()
    WHERE id = COALESCE(NEW.sale_id, OLD.sale_id);

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ÍNDICES
CREATE INDEX IF NOT EXISTS idx_client_groups_business ON client_groups(business_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_clients_group ON clients(business_id, group_id) WHERE deleted_at IS NULL;

-- TRIGGER updated_at
CREATE TRIGGER trg_client_groups_updated BEFORE UPDATE ON client_groups FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS
ALTER TABLE client_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY client_groups_policy ON client_groups FOR ALL USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));
