-- ============================================================
-- SeguimientoPro — Migración 029: limpieza del catálogo
-- 1. Une 4 fichas sin SKU con la misma ficha que sí tiene SKU y puntos.
-- 2. Saca del catálogo 4 ofertas viejas; quien las tenga entre sus productos las conserva.
-- 3. Corrige tildes y errores de escritura en los nombres.
-- No cambia precios, costos ni existencias, y no borra productos de ningún negocio.
-- ============================================================

-- 1. Repetidos
CREATE TEMP TABLE catalog_merge ON COMMIT DROP AS
SELECT vieja.id AS old_id, buena.id AS new_id, buena.name, buena.sku, buena.points
FROM (VALUES
  ('Delineador Liquido para Ojos Mary Kay At Play Black', '10201243'),
  ('Duos de Rubor en Polvo Mary Kay At Play Coral Sky', '10189857'),
  ('Duos de Rubor en Polvo Mary Kay At Play Pink Shine', '10189854'),
  ('Duo de sombras AtPlay Dreamy Mauve', '10189887')
) AS v(old_name, sku)
JOIN catalog_products vieja ON vieja.name = v.old_name AND vieja.sku IS NULL
JOIN catalog_products buena ON buena.sku = v.sku;

UPDATE products p
SET catalog_product_id = m.new_id,
    name = CASE WHEN p.name = c.name THEN m.name ELSE p.name END,
    sku = COALESCE(p.sku, m.sku),
    points = COALESCE(p.points, m.points)
FROM catalog_merge m
JOIN catalog_products c ON c.id = m.old_id
WHERE p.catalog_product_id = m.old_id;

DELETE FROM catalog_products WHERE id IN (SELECT old_id FROM catalog_merge);

-- 2. Ofertas viejas: el producto de cada negocio conserva la foto que mostraba.
CREATE TEMP TABLE catalog_offers ON COMMIT DROP AS
SELECT id, image_url FROM catalog_products
WHERE sku IS NULL AND (name LIKE 'ULTIMO ANTOJO %OFF' OR name LIKE 'PAQUETE DE MADRES %OFF');

UPDATE products p SET image_url = o.image_url
FROM catalog_offers o
WHERE p.catalog_product_id = o.id AND p.image_url IS NULL AND o.image_url IS NOT NULL;

DELETE FROM catalog_products WHERE id IN (SELECT id FROM catalog_offers);

-- 3. Nombres
CREATE TEMP TABLE catalog_names ON COMMIT DROP AS
SELECT id, name AS old_name, name AS new_name FROM catalog_products;

DO $$
DECLARE
  fix TEXT[];
BEGIN
  FOREACH fix SLICE 1 IN ARRAY ARRAY[
    ['AtPlay', 'At Play'], ['KayAt', 'Kay At'], ['Thelook', 'The Look'],
    ['Ligth', 'Light'], ['Lenghtening', 'Lengthening'], ['SHINNY', 'SHINY'], ['ESMERALD', 'EMERALD'],
    ['Pestanina', 'Pestañina'], ['Locion', 'Loción'], ['Edicion', 'Edición'], ['Balsamo', 'Bálsamo'],
    ['Lapiz', 'Lápiz'], ['Liquido', 'Líquido'], ['liquido', 'líquido'], ['Karite', 'Karité'],
    ['Metalico', 'Metálico'], ['Tonico', 'Tónico'], ['Jabon', 'Jabón'], ['Duo', 'Dúo'], ['Duos', 'Dúos'],
    ['Plumon', 'Plumón'], ['Crayon', 'Crayón'], ['Calidos', 'Cálidos'], ['Citricas', 'Cítricas'],
    ['Carbon', 'Carbón'], ['Dia', 'Día'], ['Dinamicas', 'Dinámicas'], ['Expresion', 'Expresión'],
    ['Humectacion', 'Humectación'], ['Lineas', 'Líneas'], ['Parpados', 'Párpados'],
    ['Proteccion', 'Protección'], ['Recuperacion', 'Recuperación'], ['reduccion', 'reducción'],
    ['Traslucido', 'Traslúcido'], ['vacia', 'vacía'], ['vacio', 'vacío'], ['Accion', 'Acción'],
    ['ACIDO', 'ÁCIDO'], ['FERULICO', 'FERÚLICO']
  ] LOOP
    UPDATE catalog_names SET new_name = regexp_replace(new_name, '\m' || fix[1] || '\M', fix[2], 'g');
  END LOOP;
END $$;

-- El nombre que alguien cambió a mano en su negocio se respeta.
UPDATE products p SET name = n.new_name
FROM catalog_names n
WHERE p.catalog_product_id = n.id AND p.name = n.old_name AND n.new_name <> n.old_name;

UPDATE catalog_products c SET name = n.new_name
FROM catalog_names n
WHERE c.id = n.id AND n.new_name <> n.old_name;
