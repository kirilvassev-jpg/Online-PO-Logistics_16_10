/*
  # Добавяне на поле за общи забележки към заявките

  1. Промени
    - Добавяне на колона `general_notes` в таблица `orders`
    - Типът е TEXT за дълги текстови бележки
    - По подразбиране е NULL (не задължително поле)

  2. Забележки
    - Полето позволява клиентите да добавят допълнителна информация
    - Съхранява се в архива на заявките
    - Включва се в Excel експорта
*/

-- Добавяне на колона за общи забележки
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'general_notes'
  ) THEN
    ALTER TABLE orders ADD COLUMN general_notes TEXT DEFAULT '';
  END IF;
END $$;
