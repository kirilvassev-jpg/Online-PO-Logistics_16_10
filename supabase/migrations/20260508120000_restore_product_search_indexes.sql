/*
  # Възстановяване на индекси за търсене по продукти

  Миграция 20251219123516 изтри trigram индексите на `name` и `code`,
  което направи ILIKE търсенето бавно (full table scan).

  1. Свети pg_trgm разширение в extensions schema
  2. Добавя GIN trigram индекс на name (бе изтрит)
  3. Гарантира GIN trigram индекс на code_bora (може да липсва)
  4. Добавя composite B-tree индекс (category_id, code_bora) за комбинирано филтриране
*/

-- Активираме pg_trgm разширение
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Trigram индекс за ILIKE търсене по name
CREATE INDEX IF NOT EXISTS idx_products_name_trgm
  ON products USING gin (name extensions.gin_trgm_ops);

-- Trigram индекс за ILIKE търсене по code_bora
CREATE INDEX IF NOT EXISTS idx_products_code_bora_trgm
  ON products USING gin (code_bora extensions.gin_trgm_ops);

-- Composite индекс за бързо филтриране по категория + сортиране по code_bora
CREATE INDEX IF NOT EXISTS idx_products_category_code_bora
  ON products (category_id, code_bora);
