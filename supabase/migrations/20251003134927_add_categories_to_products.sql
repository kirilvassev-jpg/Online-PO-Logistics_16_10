/*
  # Add Categories to Products

  1. New Tables
    - `categories`
      - `id` (uuid, primary key) - Unique identifier for each category
      - `name` (text, unique) - Name of the category
      - `created_at` (timestamptz) - Timestamp when category was created

  2. Changes to Existing Tables
    - `products`
      - Add `category_id` (uuid, foreign key) - Reference to the category

  3. Security
    - Enable RLS on `categories` table
    - Add policy for authenticated users to read categories
    - Add policy for admin to manage categories

  4. Initial Data
    - Insert default categories
*/

-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Add category_id to products table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'category_id'
  ) THEN
    ALTER TABLE products ADD COLUMN category_id uuid REFERENCES categories(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Enable RLS on categories
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Policy: All authenticated users can read categories
CREATE POLICY "Authenticated users can read categories"
  ON categories
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy: Admin can insert categories
CREATE POLICY "Admin can insert categories"
  ON categories
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Policy: Admin can update categories
CREATE POLICY "Admin can update categories"
  ON categories
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Policy: Admin can delete categories
CREATE POLICY "Admin can delete categories"
  ON categories
  FOR DELETE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Insert default categories
INSERT INTO categories (name) VALUES
  ('Строителни материали'),
  ('Инструменти'),
  ('Електрически материали'),
  ('Водопроводни материали'),
  ('Бояджийски материали'),
  ('Други')
ON CONFLICT (name) DO NOTHING;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
