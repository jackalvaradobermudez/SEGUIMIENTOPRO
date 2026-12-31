-- ============================================================
-- SeguimientoPro — Migración 042: eliminar una venta
-- 1. delete_sale: saca una venta de todas las pantallas y cifras, y deshace lo que movió.
-- 2. El historial de cambios dice "eliminó" cuando algo se elimina desde la app.
-- La fila se conserva con deleted_at, así que el número no se repite y soporte puede recuperarla.
-- No cambia ningún dato guardado. Aplicar ANTES de publicar el código.
-- ============================================================

-- 1. ELIMINAR UNA VENTA
-- p_confirm_number: el número que escribió la persona. Solo puede faltar si la venta está
-- cancelada y no tiene abonos: en las demás hay dinero o productos de por medio.
CREATE OR REPLACE FUNCTION delete_sale(p_sale_id UUID, p_business_id UUID, p_confirm_number INTEGER DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale sales%ROWTYPE;
BEGIN
  -- Mismo bloqueo que check_payment (034): ningún abono entra mientras se elimina.
  SELECT * INTO v_sale FROM sales
  WHERE id = p_sale_id AND business_id = p_business_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'delete_sale_missing';
  END IF;
  -- Un doble envío no deshace nada dos veces.
  IF v_sale.deleted_at IS NOT NULL THEN
    RETURN;
  END IF;
  IF (v_sale.status <> 'cancelled' OR v_sale.paid_amount > 0)
     AND p_confirm_number IS DISTINCT FROM v_sale.sale_number THEN
    RAISE EXCEPTION 'delete_sale_unconfirmed';
  END IF;

  -- La migración 014 devuelve los productos al inventario al cambiar el estado.
  -- Si ya estaba cancelada, ya se devolvieron.
  UPDATE sales SET status = 'cancelled' WHERE id = p_sale_id AND status <> 'cancelled';
  UPDATE payments SET deleted_at = NOW() WHERE sale_id = p_sale_id AND deleted_at IS NULL;
  UPDATE reminders SET is_completed = TRUE, completed_at = NOW() WHERE sale_id = p_sale_id AND NOT is_completed;
  -- La cotización de origen queda disponible para convertirla otra vez.
  UPDATE quotes SET sale_id = NULL, status = 'sent' WHERE sale_id = p_sale_id;
  UPDATE sales SET deleted_at = NOW() WHERE id = p_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION delete_sale(UUID, UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION delete_sale(UUID, UUID, INTEGER) TO authenticated, service_role;

-- 2. HISTORIAL DE CAMBIOS (igual que en la 027, más el caso de deleted_at)
CREATE OR REPLACE FUNCTION audit_entity()
RETURNS TRIGGER
LANGUAGE plpgsql
-- Escribe como dueña de la tabla: nadie puede insertar en el historial a mano.
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'create');
  ELSIF TG_OP = 'DELETE' THEN
    -- Al borrar una cuenta, el negocio ya no existe y no hay dónde guardar el historial.
    IF EXISTS (SELECT 1 FROM businesses WHERE id = OLD.business_id) THEN
      INSERT INTO audit_log (business_id, entity, entity_id, action)
      VALUES (OLD.business_id, TG_TABLE_NAME, OLD.id, 'delete');
    END IF;
  ELSIF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'delete');
  -- Las existencias ya quedan en inventory_movements; lo demás sí es un cambio.
  ELSIF to_jsonb(NEW) - 'stock' - 'updated_at' IS DISTINCT FROM to_jsonb(OLD) - 'stock' - 'updated_at' THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'update');
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE EXECUTE ON FUNCTION audit_entity() FROM PUBLIC, anon, authenticated;
