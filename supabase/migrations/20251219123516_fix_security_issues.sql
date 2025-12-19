/*
  # Fix Security Issues

  1. Performance Improvements
    - Add index on `orders.user_id` to cover foreign key constraint
    - Remove unused indexes on `products` table that are not being utilized

  2. Security Improvements
    - Consolidate multiple permissive RLS policies on `orders` table
    - Remove redundant admin-specific policies since the main policy already covers admin access

  ## Changes Made

  ### Indexes
  - Create `idx_orders_user_id` on `orders(user_id)` for foreign key performance
  - Drop unused trigram indexes on products (name and code)
  - Drop unused B-tree index on products category_id
  - Drop unused B-tree index on products code (keeping the unique constraint index)

  ### RLS Policies
  - Drop redundant "Admin can read all orders" policy (covered by main policy)
  - Drop redundant "Admin can update orders" policy (covered by main policy)
  - Keep single "Users can manage own orders" policy that handles both users and admin

  ## Notes
  - The following items require manual configuration in Supabase Dashboard:
    1. Auth DB Connection Strategy: Change from fixed (10) to percentage-based
    2. Leaked Password Protection: Enable HaveIBeenPwned integration in Auth settings
*/

-- Add index for orders.user_id foreign key
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);

-- Remove unused indexes on products table
DROP INDEX IF EXISTS public.idx_products_name_trgm;
DROP INDEX IF EXISTS public.idx_products_code_trgm;
DROP INDEX IF EXISTS public.idx_products_category_id;
DROP INDEX IF EXISTS public.idx_products_code;

-- Drop redundant RLS policies on orders table
DROP POLICY IF EXISTS "Admin can read all orders" ON public.orders;
DROP POLICY IF EXISTS "Admin can update orders" ON public.orders;

-- The "Users can manage own orders" policy already handles both regular users and admin
-- No need to create new policies since the existing one covers all cases
