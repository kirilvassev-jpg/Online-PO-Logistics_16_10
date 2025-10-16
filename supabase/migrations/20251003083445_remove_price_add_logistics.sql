/*
  # Remove Price Field and Prepare for Logistics Features

  ## Overview
  Removes all financial fields from the products table as the application
  is transitioning to a logistics-focused order system without pricing.

  ## Changes to Tables
  
  ### 1. `products` table modifications
  - Remove `price` column (no longer needed for logistics-only system)

  ## Important Notes
  1. This is a non-destructive migration using ALTER TABLE DROP COLUMN
  2. Products will only contain: code, name, unit, and quantity tracking
  3. No financial calculations will be performed in the new system
*/

-- Remove price column from products table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'price'
  ) THEN
    ALTER TABLE products DROP COLUMN price;
  END IF;
END $$;