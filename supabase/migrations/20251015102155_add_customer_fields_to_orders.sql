/*
  # Добавяне на всички полета за клиентски данни към таблица orders

  ## Обща Информация
  Тази миграция добавя всички задължителни полета за пълна B2B заявка,
  включително данни на клиента и детайли за актуването.

  ## 1. Нови Полета - ДАННИ НА КЛИЕНТА
    - `eik_vat` (text) - ЕИК/ДДС номер на фирмата
    - `mol` (text) - Материално отговорно лице (МОЛ)
    - `address` (text) - Адрес на фирмата
    - `contact_person` (text) - Лице за контакт

  ## 2. Модификации на Съществуващи Полета
    - `project_name_or_number` - задължително поле (NOT NULL)
    - `general_notes` - преименувано на `act_notes` (вече съществува)
    - `act_date` - дата на създаване на акта (вече съществува)

  ## 3. Забележки
    - Всички нови полета са задължителни (NOT NULL) с празен string по подразбиране
    - Съществуващите заявки ще получат празни стойности
    - Новите заявки ще изискват попълване на всички полета
    - UTF-8 кодиране за кирилица е осигурено автоматично от PostgreSQL

  ## 4. Сигурност
    - RLS политиките остават непроменени
    - Потребителите могат да създават и виждат само собствените си заявки
*/

-- Добавяне на ЕИК/ДДС номер
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS eik_vat text NOT NULL DEFAULT '';

-- Добавяне на МОЛ (Материално отговорно лице)
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS mol text NOT NULL DEFAULT '';

-- Добавяне на адрес
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';

-- Добавяне на лице за контакт
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS contact_person text NOT NULL DEFAULT '';

-- Осигуряване че project_name_or_number е задължително
-- Първо попълваме NULL стойностите
UPDATE orders 
SET project_name_or_number = '' 
WHERE project_name_or_number IS NULL;

ALTER TABLE orders 
ALTER COLUMN project_name_or_number SET NOT NULL,
ALTER COLUMN project_name_or_number SET DEFAULT '';

-- Осигуряване че act_date е задължително
-- Първо попълваме NULL стойностите
UPDATE orders 
SET act_date = CURRENT_DATE 
WHERE act_date IS NULL;

ALTER TABLE orders 
ALTER COLUMN act_date SET NOT NULL,
ALTER COLUMN act_date SET DEFAULT CURRENT_DATE;

-- Осигуряване че act_notes е задължително
-- Първо попълваме NULL стойностите
UPDATE orders 
SET act_notes = '' 
WHERE act_notes IS NULL;

ALTER TABLE orders 
ALTER COLUMN act_notes SET NOT NULL,
ALTER COLUMN act_notes SET DEFAULT '';

-- Коментари за документация
COMMENT ON COLUMN orders.eik_vat IS 'ЕИК или ДДС номер на фирмата';
COMMENT ON COLUMN orders.mol IS 'Материално отговорно лице (МОЛ)';
COMMENT ON COLUMN orders.address IS 'Адрес на фирмата';
COMMENT ON COLUMN orders.contact_person IS 'Лице за контакт';
COMMENT ON COLUMN orders.act_date IS 'Дата на създаване на акта';
COMMENT ON COLUMN orders.act_notes IS 'Общи забележки към акта';
