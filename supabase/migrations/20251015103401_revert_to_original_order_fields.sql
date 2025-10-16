/*
  # Връщане към оригинална структура на заявките

  ## Обща Информация
  Тази миграция премахва полетата за актуване и връща оригиналните полета
  за заявките според изискванията на клиента.

  ## 1. Премахнати Полета (стари полета за актуване)
    - `eik_vat` - ЕИК/ДДС номер (вече не се използва)
    - `mol` - МОЛ (вече не се използва)
    - `address` - Адрес на фирмата (вече не се използва)
    - `contact_person` - Лице за контакт (вече не се използва)
    - `act_person_name` - Име на актуващия (вече не се използва)
    - `act_person_position` - Длъжност на актуващия (вече не се използва)
    - `act_date` - Дата на акта (вече не се използва)
    - `act_notes` - Забележки към акта (вече не се използва)

  ## 2. Добавени/Възстановени Полета (оригинална структура)
    - `applicant_full_name` (text) - Име и фамилия на заявителя
    - `applicant_position` (text) - Длъжност на заявителя
    - `technical_contact` (text) - Лице за технически въпроси
    - `receiving_contact` (text) - Лице при получаване на стоки
    - `request_type` (text) - Вид заявка (delivery/quote)
    - `desired_date` (text) - Желана дата на доставка
    - `delivery_address` (text) - Адрес за доставка

  ## 3. Забележки
    - Всички нови полета са задължителни (NOT NULL) с празен string по подразбиране
    - Старите данни остават непокътнати за съществуващи записи
    - `project_name_or_number` остава в таблицата
*/

-- Добавяне на оригиналните полета
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS applicant_full_name text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS applicant_position text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS technical_contact text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS receiving_contact text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS request_type text NOT NULL DEFAULT 'delivery',
ADD COLUMN IF NOT EXISTS desired_date text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS delivery_address text NOT NULL DEFAULT '';

-- Премахване на старите полета за актуване (ако съществуват)
ALTER TABLE orders 
DROP COLUMN IF EXISTS eik_vat,
DROP COLUMN IF EXISTS mol,
DROP COLUMN IF EXISTS address,
DROP COLUMN IF EXISTS contact_person,
DROP COLUMN IF EXISTS act_person_name,
DROP COLUMN IF EXISTS act_person_position,
DROP COLUMN IF EXISTS act_date,
DROP COLUMN IF EXISTS act_notes;

-- Осигуряване че general_notes остава (може да е било премахнато)
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS general_notes text DEFAULT '';

-- Коментари за документация
COMMENT ON COLUMN orders.applicant_full_name IS 'Име и фамилия на заявителя';
COMMENT ON COLUMN orders.applicant_position IS 'Длъжност на заявителя';
COMMENT ON COLUMN orders.technical_contact IS 'Лице за контакт - технически въпроси';
COMMENT ON COLUMN orders.receiving_contact IS 'Лице за контакт - получаване на стоки';
COMMENT ON COLUMN orders.request_type IS 'Вид заявка: delivery (доставка) или quote (оферта)';
COMMENT ON COLUMN orders.desired_date IS 'Желана дата на доставка';
COMMENT ON COLUMN orders.delivery_address IS 'Адрес за доставка';
