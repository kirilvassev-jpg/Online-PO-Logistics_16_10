/*
  # Add Admin Policies for Products Management

  1. Changes
    - Add INSERT policy for admin to create products
    - Add UPDATE policy for admin to modify products
    - Add DELETE policy for admin to delete products

  2. Security
    - Only the admin user (k.vassev@raicommerce.bg) can INSERT, UPDATE, and DELETE products
    - All authenticated users can still SELECT products (existing policy)

  3. Important Notes
    - This fixes the issue where products couldn't be deleted from the database
    - Admin email is hardcoded as per application requirements
*/

-- Policy: Admin can insert products
CREATE POLICY "Admin can insert products"
  ON products
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Policy: Admin can update products
CREATE POLICY "Admin can update products"
  ON products
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Policy: Admin can delete products
CREATE POLICY "Admin can delete products"
  ON products
  FOR DELETE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );
