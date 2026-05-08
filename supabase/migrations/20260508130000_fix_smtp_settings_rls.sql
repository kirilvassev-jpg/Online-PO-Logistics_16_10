/*
  # Fix smtp_settings RLS — само admin има достъп

  Проблем: Политиката "Authenticated users can read SMTP settings"
  позволяваше на ВСЕКИ влязъл потребител да прочете smtp_pass.

  Промени:
  1. Изтриваме всички стари политики
  2. SELECT, INSERT, UPDATE, DELETE — само за потребители с role = 'admin' в profiles
  3. send-order-email Edge Function използва service_role client (заобикаля RLS)
     и не се нуждае от отделна политика за service_role
*/

-- Изтриване на стари политики
DROP POLICY IF EXISTS "Authenticated users can read SMTP settings" ON smtp_settings;
DROP POLICY IF EXISTS "Service role can insert SMTP settings" ON smtp_settings;
DROP POLICY IF EXISTS "Service role can update SMTP settings" ON smtp_settings;
DROP POLICY IF EXISTS "Service role can delete SMTP settings" ON smtp_settings;

-- Само admin може да чете SMTP настройките
CREATE POLICY "Admin can read SMTP settings"
  ON smtp_settings FOR SELECT
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (SELECT auth.uid())) = 'admin'
  );

-- Само admin може да добавя
CREATE POLICY "Admin can insert SMTP settings"
  ON smtp_settings FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (SELECT auth.uid())) = 'admin'
  );

-- Само admin може да обновява
CREATE POLICY "Admin can update SMTP settings"
  ON smtp_settings FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (SELECT auth.uid())) = 'admin'
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (SELECT auth.uid())) = 'admin'
  );

-- Само admin може да изтрива
CREATE POLICY "Admin can delete SMTP settings"
  ON smtp_settings FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (SELECT auth.uid())) = 'admin'
  );
