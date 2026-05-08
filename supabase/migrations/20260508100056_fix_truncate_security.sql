DROP FUNCTION IF EXISTS truncate_products_table();

CREATE OR REPLACE FUNCTION truncate_products_table()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  SELECT role INTO v_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Нямате права за тази операция. Изисква се роля: admin.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  TRUNCATE TABLE public.products RESTART IDENTITY CASCADE;
  TRUNCATE TABLE public.categories RESTART IDENTITY CASCADE;

  RAISE NOTICE 'Каталогът е изчистен от потребител: %', auth.uid();
END;
$$;

GRANT EXECUTE ON FUNCTION truncate_products_table() TO authenticated;
