CREATE TABLE public.logistics_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  title text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.logistics_contacts ENABLE ROW LEVEL SECURITY;

-- Всички автентикирани потребители могат да четат
CREATE POLICY "Authenticated users can read logistics contacts"
  ON public.logistics_contacts FOR SELECT
  TO authenticated
  USING (true);

-- Само admin може да управлява
CREATE POLICY "Admins can manage logistics contacts"
  ON public.logistics_contacts FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Начални данни
INSERT INTO public.logistics_contacts (name, title, phone, email, sort_order) VALUES
  ('Димитрина Младенова', 'Експерт Логистика', '+359 88 531 8186', 'd.mladenova@raicommerce.bg', 1),
  ('Кирил Васев', 'Директор Логистика', '+359 88 644 32 75', 'k.vassev@raicommerce.bg', 2),
  ('Мария Козарева', 'Старши експерт Логистика', '+359 88 531 8186', 'm.kozareva@raicommerce.bg', 3),
  ('Милен Медаров', 'Специалист Закупуване', '+359 88 236 4794', 'mi.medarov@raicommerce.bg', 4),
  ('Николай Динчов', 'Мениджър доставки и складиране', '+359 88 921 9093', 'n.dinchov@raicommerce.bg', 5);
