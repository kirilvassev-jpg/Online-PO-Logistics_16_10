/*
  # Fix Admin Delete Policy for Products

  1. Issue
    - The existing DELETE policy may not work correctly in all contexts
    - Need to ensure admin can reliably delete products

  2. Changes
    - Drop existing admin policies
    - Recreate them with improved logic
    - Use more reliable auth checks

  3. Security
    - Only admin (k.vassev@raicommerce.bg) can modify products
    - All authenticated users can read products
*/

-- Drop existing admin policies
DROP POLICY IF EXISTS "Admin can insert products" ON products;
DROP POLICY IF EXISTS "Admin can update products" ON products;
DROP POLICY IF EXISTS "Admin can delete products" ON products;

-- Recreate with improved logic
CREATE POLICY "Admin can insert products"
  ON products
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.jwt()->>'email' = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can update products"
  ON products
  FOR UPDATE
  TO authenticated
  USING (
    auth.jwt()->>'email' = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    auth.jwt()->>'email' = 'k.vassev@raicommerce.bg'
  );

CREATE POLICY "Admin can delete products"
  ON products
  FOR DELETE
  TO authenticated
  USING (
    auth.jwt()->>'email' = 'k.vassev@raicommerce.bg'
  );
