/*
  # Add Warehouse Role and Order Item Checks

  1. Update profiles role constraint to include 'warehouse'
  2. Set warehouse role for specified users
  3. Create order_item_checks table (items are stored as JSONB in orders.items,
     so warehouse status is tracked in a separate normalized table keyed by
     order_id + item_index)
  4. RLS policies for warehouse/logistics/admin users
  5. Expand the existing logistics orders policy to include warehouse role
*/

-- Update role constraint
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin', 'user', 'logistics', 'warehouse'));

-- Set warehouse role for specified users
UPDATE public.profiles SET role = 'warehouse'
WHERE email IN ('p.stoicova@raicommerce.bg', 't.kaleva@raicommerce.bg');

-- Create order_item_checks table to track warehouse status per item
-- (items are stored as JSONB in orders.items, so we key by order_id + item_index)
CREATE TABLE IF NOT EXISTS public.order_item_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  item_index integer NOT NULL,
  item_code text NOT NULL DEFAULT '',
  warehouse_status text NOT NULL DEFAULT 'Непроверено',
  checked_by text,
  checked_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(order_id, item_index)
);

ALTER TABLE public.order_item_checks ENABLE ROW LEVEL SECURITY;

-- Policies: warehouse, logistics, and admin can read item checks
CREATE POLICY "Warehouse can read all order item checks"
  ON public.order_item_checks
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics', 'warehouse')
    )
  );

CREATE POLICY "Warehouse can insert order item checks"
  ON public.order_item_checks
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics', 'warehouse')
    )
  );

CREATE POLICY "Warehouse can update order item checks"
  ON public.order_item_checks
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics', 'warehouse')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics', 'warehouse')
    )
  );

-- Expand orders read policy to include warehouse role
DROP POLICY IF EXISTS "Logistics can read all orders" ON public.orders;

CREATE POLICY "Logistics can read all orders"
  ON public.orders
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'logistics', 'warehouse')
    )
  );
