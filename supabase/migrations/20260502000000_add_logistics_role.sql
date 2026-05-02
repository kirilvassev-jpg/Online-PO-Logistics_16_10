/*
  # Add Logistics Role

  1. Changes
    - Update the `role` column constraint in `profiles` table to allow 'logistics' value
    - Set role 'logistics' for specific users by email
    - Update RLS policies on `orders` table to allow logistics users to read and update all orders

  2. New Role Behaviour
    - 'admin'     → full access
    - 'logistics' → access to Logistics module (read + update orders)
    - 'user'      → catalog only
*/

-- Update role column to accept 'logistics' value
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin', 'user', 'logistics'));

-- Set logistics role for specified users
UPDATE public.profiles
SET role = 'logistics'
WHERE email IN (
  'd.mladenova@raicommerce.bg',
  'k.vassev@raicommerce.bg',
  'm.kozareva@raicommerce.bg',
  'mi.medarov@raicommerce.bg',
  'n.dinchov@raicommerce.bg'
);

-- Allow logistics users to read all orders
CREATE POLICY "Logistics can read all orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'logistics')
  );

-- Allow logistics users to update all orders (e.g. change status)
CREATE POLICY "Logistics can update all orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'logistics')
  )
  WITH CHECK (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'logistics')
  );
