-- ============================================================
-- SeguimientoPro — Migración 026: fotos de productos que ya no están en los PDF
-- Fotos de los sitios oficiales de Mary Kay de EE. UU., México y Reino Unido, emparejadas por nombre y tono.
-- Aplicar DESPUÉS de publicar el código: antes, los archivos no existen en el sitio.
-- ============================================================

UPDATE catalog_products c SET image_url = '/catalog/' || v.file || '.webp'
FROM (VALUES
  ('Base TimeWise 3D Luminosa Beige C 130', 'timewise-3d-luminosa-beige-c130'),
  ('Base TimeWise 3D Luminosa Beige N 150', 'timewise-3d-luminosa-beige-n150'),
  ('Base TimeWise 3D Luminosa Beige W 100', 'timewise-3d-luminosa-beige-w100'),
  ('Base TimeWise 3D Luminosa Beige W 180', 'timewise-3d-luminosa-beige-w180'),
  ('Base TimeWise 3D Mate Beige N 190', 'timewise-3d-mate-beige-n190'),
  ('Base TimeWise 3D Mate Beige N 210', 'timewise-3d-mate-beige-n210'),
  ('Base TimeWise 3D Mate Beige W 160', 'timewise-3d-mate-beige-w160'),
  ('Base TimeWise 3D Mate Beige W 180', 'timewise-3d-mate-beige-w180'),
  ('Base TimeWise 3D Mate Bronze C 160', 'timewise-3d-mate-bronze-c160'),
  ('Base TimeWise 3D Mate Bronze C 170', 'timewise-3d-mate-bronze-c170'),
  ('Base TimeWise 3D Mate Bronze W 120', 'timewise-3d-mate-bronze-w120'),
  ('Brillo Labial Mary Kay - Fancy Nancy', 'fancy-nancy'),
  ('Brillo Labial Mary Kay Edicion Limitada Cherry Red Cream', 'cherry-red'),
  ('Brillo Labial Mary Kay Edicion Limitada Lilac Love Brillante', 'lilac-love'),
  ('Labial En Gel Semi-Mate Mary Kay Midnight Red Semi-matte', 'midnight-red'),
  ('Labial En Gel Semi-Mate Mary Kay Subdued Nude Mate', 'subdued-nude'),
  ('Labial Gel Semi-Shine Mary Kay Romantic Pink Shine', 'romantic-pink'),
  ('Rubor en Barra Mary Kay Edicion Limitada (Kind Spirit)', 'kind-spirit'),
  ('Rubor en Barra Mary Kay Edicion Limitada (Spark Change)', 'spark-change'),
  ('Rubor Compacto Mary Kay Chromafusion Golden Copper', 'golden-copper'),
  ('Sombras Compactas Mary Kay Chromafusion SHINNY PENNY', 'shiny-penny'),
  ('Crayon para contorno Mary Kay At Play - Get Sculpted 2', 'at-play-get-sculpted-2'),
  ('Mary Kay At Play Polvo para Rostro Multifuncional Edicion Limitada Canyon Sunrise', 'at-play-canyon-sunrise'),
  ('Pestanina Lash Love a Prueba de Agua Mary Kay I ♥ Black', 'lash-love-waterproof'),
  ('Brocha Ovalada para bases Mary Kay', 'brocha-ovalada'),
  ('Minimizador de Apariencia de Bolsas Mary Kay', 'minimizador-de-bolsas'),
  ('Mascarilla Hidratante en Crema Mary Kay Edicion Limitada', 'mascarilla-hidratante-en-crema'),
  ('Mascarilla Humectante en Gel Efecto Renovador TimeWise', 'mascarilla-en-gel-timewise'),
  ('Aceite Nutriente Mary Kay Naturally', 'aceite-nutriente'),
  ('Paleta de Sombra de Matices Calidos Mary Kay - Edicion Limitada', 'paleta-matices-calidos'),
  ('Fragancia Mary Kay At Play', '10197360'),
  ('Locion Facial Hidratante Intensiva FPS 30 MKMen', '10270021')
) AS v(name, file)
WHERE c.sku IS NULL AND c.image_url IS NULL AND c.name = v.name;
