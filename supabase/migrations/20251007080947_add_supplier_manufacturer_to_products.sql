/*
  # Добавяне на полета за доставчик и производител

  1. Промени
    - Добавяне на колона `supplier` (доставчик) в таблица `products`
    - Добавяне на колона `manufacturer` (производител) в таблица `products`
    - И двете колони са TEXT и незадължителни (могат да бъдат NULL)

  2. Индекси
    - Индекс за търсене по доставчик
    - Индекс за търсене по производител
    - Композитен индекс за филтриране по множество критерии

  3. Забележки
    - Полетата са незадължителни при импорт
    - Позволяват филтриране на материалите по доставчик и производител
    - Оптимизирани за бързо филтриране
*/

-- Добавяне на колони за доставчик и производител
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'supplier'
  ) THEN
    ALTER TABLE products ADD COLUMN supplier TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'manufacturer'
  ) THEN
    ALTER TABLE products ADD COLUMN manufacturer TEXT;
  END IF;
END $$;

-- Индекси за оптимизация на филтриране
CREATE INDEX IF NOT EXISTS idx_products_supplier 
ON products (supplier) WHERE supplier IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_manufacturer 
ON products (manufacturer) WHERE manufacturer IS NOT NULL;

-- Композитен индекс за комбинирано филтриране
CREATE INDEX IF NOT EXISTS idx_products_category_supplier_manufacturer 
ON products (category_id, supplier, manufacturer);
