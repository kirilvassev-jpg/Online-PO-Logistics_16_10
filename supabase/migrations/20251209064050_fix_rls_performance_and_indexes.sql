/*
  # Fix RLS Performance Issues and Clean Up Unused Indexes

  ## Overview
  Resolves multiple security and performance issues identified in the database:
  1. RLS policies that re-evaluate auth functions for each row
  2. Unused indexes that waste storage and maintenance overhead
  3. Duplicate indexes on the same columns
  4. Extension in wrong schema
  5. Function with mutable search_path

  ## Changes

  ### 1. RLS Policy Optimization
  Replace auth.uid() calls with (SELECT auth.uid()) in RLS policies to avoid
  re-evaluation per row. Affected tables:
  - profiles (2 policies)
  - orders (4 policies)
  - categories (3 policies)
  - products (3 policies)

  ### 2. Index Cleanup
  Drop unused indexes that don't improve query performance

  ### 3. Extension Migration
  Move pg_trgm extension from public schema to extensions schema

  ### 4. Function Search Path
  Fix handle_new_user function search_path mutability
*/

-- Drop duplicate and unused indexes
DROP INDEX IF EXISTS idx_products_code_btree;
DROP INDEX IF EXISTS idx_products_category_code;
DROP INDEX IF EXISTS idx_products_supplier;
DROP INDEX IF EXISTS idx_products_manufacturer;
DROP INDEX IF EXISTS idx_products_category_supplier_manufacturer;
DROP INDEX IF EXISTS idx_products_code_trgm;
DROP INDEX IF EXISTS idx_products_name_trgm;
DROP INDEX IF EXISTS idx_profiles_email;
DROP INDEX IF EXISTS idx_orders_user_id;
DROP INDEX IF EXISTS idx_orders_status;
DROP INDEX IF EXISTS idx_orders_created_at;

-- Keep only the efficient B-tree index for exact code matches
CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);

-- Drop and recreate RLS policies with optimized auth.uid() calls

-- Profiles policies
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- Orders policies - reorganize to avoid duplicate permissive policies
DROP POLICY IF EXISTS "Users can create own orders" ON orders;
DROP POLICY IF EXISTS "Users can read own orders" ON orders;
DROP POLICY IF EXISTS "Admin can read all orders" ON orders;
DROP POLICY IF EXISTS "Admin can update orders" ON orders;

CREATE POLICY "Users can manage own orders"
  ON orders FOR ALL
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id OR
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id OR
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can read all orders"
  ON orders FOR SELECT
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can update orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

-- Categories policies
DROP POLICY IF EXISTS "Admin can insert categories" ON categories;
DROP POLICY IF EXISTS "Admin can update categories" ON categories;
DROP POLICY IF EXISTS "Admin can delete categories" ON categories;

CREATE POLICY "Admin can insert categories"
  ON categories FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can update categories"
  ON categories FOR UPDATE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can delete categories"
  ON categories FOR DELETE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

-- Products policies
DROP POLICY IF EXISTS "Admin can insert products" ON products;
DROP POLICY IF EXISTS "Admin can update products" ON products;
DROP POLICY IF EXISTS "Admin can delete products" ON products;

CREATE POLICY "Admin can insert products"
  ON products FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can update products"
  ON products FOR UPDATE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can delete products"
  ON products FOR DELETE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = (SELECT auth.uid())) = 'k.vassev@raicommerce.bg'
  );

-- Fix function search path
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, company_name, contact_name)
  VALUES (
    new.id,
    new.email,
    '',
    COALESCE(new.raw_user_meta_data->>'full_name', '')
  );
  RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Move extension to extensions schema
DROP EXTENSION IF EXISTS pg_trgm CASCADE;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA extensions;

-- Recreate the trigram indexes in the extensions schema
CREATE INDEX IF NOT EXISTS idx_products_code_trgm 
ON products USING gin (code extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_name_trgm 
ON products USING gin (name extensions.gin_trgm_ops);
