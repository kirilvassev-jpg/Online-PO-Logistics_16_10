/*
  # Критични функции за управление на данните

  1. Функции
    - `truncate_products_table()` - Безопасно изчистване на таблицата products с RESTART IDENTITY
    - `get_distinct_suppliers()` - Извличане на нормализирани уникални доставчици
    - `get_distinct_manufacturers()` - Извличане на нормализирани уникални производители
    - `get_distinct_categories()` - Извличане на нормализирани уникални категории

  2. Сигурност
    - Всички функции са достъпни само за authenticated потребители
    - Използва UPPER(TRIM()) за гарантирана нормализация
    - DISTINCT елиминира дубликати
    - RESTART IDENTITY гарантира пълно изчистване

  3. Забележки
    - Функциите използват SECURITY DEFINER за admin операции
    - Филтрите винаги връщат чисти, нормализирани данни
*/

-- Функция за безопасно TRUNCATE на products таблицата
CREATE OR REPLACE FUNCTION truncate_products_table()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Изчистване на таблицата с RESTART IDENTITY
  TRUNCATE TABLE products RESTART IDENTITY CASCADE;
END;
$$;

-- Функция за извличане на нормализирани уникални доставчици
CREATE OR REPLACE FUNCTION get_distinct_suppliers()
RETURNS TABLE (supplier text)
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT UPPER(TRIM(p.supplier)) as supplier
  FROM products p
  WHERE p.supplier IS NOT NULL
    AND TRIM(p.supplier) != ''
  ORDER BY supplier;
$$;

-- Функция за извличане на нормализирани уникални производители
CREATE OR REPLACE FUNCTION get_distinct_manufacturers()
RETURNS TABLE (manufacturer text)
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT UPPER(TRIM(p.manufacturer)) as manufacturer
  FROM products p
  WHERE p.manufacturer IS NOT NULL
    AND TRIM(p.manufacturer) != ''
  ORDER BY manufacturer;
$$;

-- Функция за извличане на нормализирани уникални категории
CREATE OR REPLACE FUNCTION get_distinct_categories()
RETURNS TABLE (id uuid, name text)
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT c.id, UPPER(TRIM(c.name)) as name
  FROM categories c
  WHERE c.name IS NOT NULL
    AND TRIM(c.name) != ''
  ORDER BY name;
$$;

-- Права за достъп - authenticated потребители могат да извикват функциите
GRANT EXECUTE ON FUNCTION truncate_products_table() TO authenticated;
GRANT EXECUTE ON FUNCTION get_distinct_suppliers() TO authenticated;
GRANT EXECUTE ON FUNCTION get_distinct_manufacturers() TO authenticated;
GRANT EXECUTE ON FUNCTION get_distinct_categories() TO authenticated;
