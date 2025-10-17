/*
  # Update truncate function to also clear categories

  ## Problem
  When users click "Изчисти списъка с материали" (Clear materials):
  - Products table is cleared ✅
  - Categories table is NOT cleared ❌
  - Old "ghost" categories remain in the database
  - These ghost categories appear in the filter dropdowns
  - Users see 150 old categories even with 0 products

  ## Solution
  Update the `truncate_products_table()` function to:
  1. Clear the products table (existing behavior)
  2. Also clear ALL categories (new behavior)
  3. This ensures filters show only "Всички" after clearing

  ## Changes Made
  1. Drop the existing `truncate_products_table()` function
  2. Recreate it with additional logic to truncate categories
  3. TRUNCATE products table with RESTART IDENTITY CASCADE
  4. TRUNCATE categories table with RESTART IDENTITY CASCADE

  ## Impact
  - After clearing materials, both products AND categories are removed
  - Filter dropdowns will show only "Всички" (All)
  - No more "ghost" categories from previous imports
  - Clean slate for new imports
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS truncate_products_table();

-- Recreate with category clearing
CREATE OR REPLACE FUNCTION truncate_products_table()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Clear products table first
  TRUNCATE TABLE products RESTART IDENTITY CASCADE;
  
  -- Clear categories table to remove ghost categories
  TRUNCATE TABLE categories RESTART IDENTITY CASCADE;
  
  -- Log the operation
  RAISE NOTICE 'Successfully cleared products and categories tables';
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION truncate_products_table() TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION truncate_products_table() IS 'Clears both products and categories tables to ensure no ghost data remains';
