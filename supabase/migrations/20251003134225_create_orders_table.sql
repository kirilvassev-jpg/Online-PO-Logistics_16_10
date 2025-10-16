/*
  # Create Orders Table

  1. New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique identifier for each order
      - `user_id` (uuid, foreign key) - Reference to the user who created the order
      - `company_name` (text) - Name of the company submitting the order
      - `email` (text) - Email of the user
      - `phone` (text) - Phone number of the user
      - `applicant_full_name` (text) - Full name of the applicant
      - `applicant_position` (text) - Position of the applicant
      - `technical_contact` (text) - Technical contact person
      - `receiving_contact` (text) - Contact person for receiving goods
      - `request_type` (text) - Type of request: 'delivery' or 'quote'
      - `desired_date` (date) - Desired delivery date
      - `delivery_address` (text) - Delivery address and notes
      - `items` (jsonb) - Array of ordered items with code, name, unit, quantity
      - `status` (text) - Order status: 'pending', 'processing', 'completed', 'cancelled'
      - `created_at` (timestamptz) - Timestamp when order was created
      - `updated_at` (timestamptz) - Timestamp when order was last updated

  2. Security
    - Enable RLS on `orders` table
    - Add policy for users to create their own orders
    - Add policy for users to read their own orders
    - Add policy for admin to read all orders
    - Add policy for admin to update order status
*/

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  applicant_full_name text NOT NULL DEFAULT '',
  applicant_position text NOT NULL DEFAULT '',
  technical_contact text NOT NULL DEFAULT '',
  receiving_contact text NOT NULL DEFAULT '',
  request_type text NOT NULL DEFAULT 'delivery',
  desired_date date NOT NULL,
  delivery_address text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Policy: Users can create their own orders
CREATE POLICY "Users can create own orders"
  ON orders
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can read their own orders
CREATE POLICY "Users can read own orders"
  ON orders
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Admin can read all orders
CREATE POLICY "Admin can read all orders"
  ON orders
  FOR SELECT
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Policy: Admin can update order status
CREATE POLICY "Admin can update orders"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  )
  WITH CHECK (
    (SELECT email FROM auth.users WHERE id = auth.uid()) = 'k.vassev@raicommerce.bg'
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
