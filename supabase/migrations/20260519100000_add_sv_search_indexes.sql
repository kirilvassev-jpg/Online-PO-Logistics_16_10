/*
  # Добавяне на trigram индекси за търсене по code_sv и name_sv

  Търсачката беше разширена да включва и полетата code_sv (код СВ) и name_sv
  (наименование СВ). Добавяме GIN trigram индекси за ефективно ILIKE търсене
  по тези колони.
*/

-- Активираме pg_trgm разширение (ако вече не е активно)
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Trigram индекс за ILIKE търсене по code_sv (nullable)
CREATE INDEX IF NOT EXISTS idx_products_code_sv_trgm
  ON products USING gin (code_sv extensions.gin_trgm_ops)
  WHERE code_sv IS NOT NULL;

-- Trigram индекс за ILIKE търсене по name_sv (nullable)
CREATE INDEX IF NOT EXISTS idx_products_name_sv_trgm
  ON products USING gin (name_sv extensions.gin_trgm_ops)
  WHERE name_sv IS NOT NULL;
