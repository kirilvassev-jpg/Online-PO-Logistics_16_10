/*
  # Fix Logistics RLS Policies

  Replace the subquery-based policies with EXISTS-based policies for better
  compatibility and performance. Drops any existing logistics policies first
  to avoid conflicts.
*/

-- Drop previous logistics policies if they exist
DROP POLICY IF EXISTS "Logistics can read all orders" ON public.orders;
DROP POLICY IF EXISTS "Logistics can update all orders" ON public.orders;

-- Allow logistics and admin users to read all orders
CREATE POLICY "Logistics can read all orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics')
    )
  );

-- Allow logistics and admin users to update all orders (e.g. change status)
CREATE POLICY "Logistics can update all orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics')
    )
  );
