/*
  # Remove UNIQUE constraint on product name

  ## Overview
  This migration removes the UNIQUE constraint on the `name` column in the `products` table.
  The constraint `products_name_unique` conflicts with UPSERT operations that use `code_bora` 
  as the unique identifier.

  ## Problem
  - Two unique constraints exist: `products_code_bora_unique` and `products_name_unique`
  - UPSERT with `ON CONFLICT (code_bora)` fails when duplicate names exist
  - Error: "duplicate key value violates unique constraint products_name_unique"
  
  ## Solution
  - Keep only `products_code_bora_unique` as the primary unique identifier
  - Remove `products_name_unique` constraint
  - Allow products to have the same name if they have different BORA codes

  ## Changes Made
  1. Drop the `products_name_unique` constraint
  2. Keep `products_code_bora_unique` as the sole unique constraint
  
  ## Impact
  - UPSERT operations will now work correctly with duplicate product names
  - code_bora remains the unique identifier for products
  - Multiple products can share the same name (different variants, suppliers, etc.)
*/

-- Drop the UNIQUE constraint on name column
ALTER TABLE products
DROP CONSTRAINT IF EXISTS products_name_unique;

-- Verify the constraint is dropped
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_name_unique'
  ) THEN
    RAISE EXCEPTION 'Failed to drop products_name_unique constraint';
  END IF;
END $$;
