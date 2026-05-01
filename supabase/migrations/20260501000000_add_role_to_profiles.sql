/*
  # Add role column to profiles table

  1. Changes
    - Add `role` column to `profiles` with values 'admin' | 'user', default 'user'
    - Update RLS policies on `products`, `categories`, and `orders` to enforce
      admin-only write access at the database level using the role column

  2. Security
    - Only users with role = 'admin' can INSERT/UPDATE/DELETE products and categories
    - Only users with role = 'admin' can read all orders or update order status
    - Regular users can only read/write their own orders
    - The role column itself is readable by authenticated users but only writable
      by service_role (no direct user update allowed)

  3. How to promote a user to admin
    Run in Supabase SQL editor (requires service_role or postgres):
      UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
*/

-- Add role column to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user'
  CHECK (role IN ('admin', 'user'));

-- Helper function: returns the role of the currently authenticated user
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- =========================================================
-- Products: admin-only write policies
-- =========================================================

-- Drop any existing permissive write policies on products
DROP POLICY IF EXISTS "Admin can insert products" ON public.products;
DROP POLICY IF EXISTS "Admin can update products" ON public.products;
DROP POLICY IF EXISTS "Admin can delete products" ON public.products;

CREATE POLICY "Admin can insert products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() = 'admin');

CREATE POLICY "Admin can update products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

CREATE POLICY "Admin can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'admin');

-- =========================================================
-- Categories: admin-only write policies
-- =========================================================

DROP POLICY IF EXISTS "Admin can insert categories" ON public.categories;
DROP POLICY IF EXISTS "Admin can update categories" ON public.categories;
DROP POLICY IF EXISTS "Admin can delete categories" ON public.categories;

-- Ensure RLS is enabled on categories
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read categories
DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.categories;
CREATE POLICY "Authenticated users can view categories"
  ON public.categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin can insert categories"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() = 'admin');

CREATE POLICY "Admin can update categories"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

CREATE POLICY "Admin can delete categories"
  ON public.categories FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'admin');

-- =========================================================
-- Orders: separate policies for users vs admins
-- =========================================================

-- Drop the old catch-all policy that relied on email comparison
DROP POLICY IF EXISTS "Users can manage own orders" ON public.orders;

-- Users can insert their own orders
CREATE POLICY "Users can insert own orders"
  ON public.orders FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can read their own orders; admins can read all
CREATE POLICY "Users can read own orders, admins read all"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.get_my_role() = 'admin'
  );

-- Only admins can update orders (e.g. change status)
CREATE POLICY "Admin can update orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- Only admins can delete orders
CREATE POLICY "Admin can delete orders"
  ON public.orders FOR DELETE
  TO authenticated
  USING (public.get_my_role() = 'admin');

-- =========================================================
-- Profiles: prevent users from self-elevating their role
-- =========================================================

-- Drop existing update policy and recreate it blocking role changes
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    -- Disallow changing role via a normal authenticated update
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
  );
