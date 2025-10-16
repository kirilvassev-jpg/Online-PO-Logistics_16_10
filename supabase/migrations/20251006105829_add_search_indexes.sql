/*
  # Добавяне на индекси за оптимизация на търсене

  1. Индекси за търсене
    - Индекс за products.code (ILIKE търсене)
    - Индекс за products.name (ILIKE търсене)
    - Индекс за комбинирано търсене code + name
    - Индекс за category_id за филтриране

  2. Забележки
    - Използваме GIN индекси с pg_trgm за ефективно ILIKE търсене
    - Оптимизирано за 10,000+ записа
    - Подобрява производителността на заявки с LIKE/ILIKE
*/

-- Активираме pg_trgm разширение за триграм индексиране
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Индекс за търсене по код с триграми (за ILIKE заявки)
CREATE INDEX IF NOT EXISTS idx_products_code_trgm 
ON products USING gin (code gin_trgm_ops);

-- Индекс за търсене по име с триграми (за ILIKE заявки)
CREATE INDEX IF NOT EXISTS idx_products_name_trgm 
ON products USING gin (name gin_trgm_ops);

-- Стандартен B-tree индекс за точно търсене по код
CREATE INDEX IF NOT EXISTS idx_products_code_btree 
ON products (code);

-- Индекс за филтриране по категория
CREATE INDEX IF NOT EXISTS idx_products_category_id 
ON products (category_id);

-- Композитен индекс за комбинация от категория и код
CREATE INDEX IF NOT EXISTS idx_products_category_code 
ON products (category_id, code);
