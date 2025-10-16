/*
  # Simplify to BORA Code Only

  ## Overview
  This migration simplifies the products table to use only BORA code as the unique identifier.
  This resolves UPSERT errors and aligns with business requirements.

  ## Changes Made
  
  1. Remove Sofia Water Code:
    - Drop `code_sofiyska_voda` column
    - Remove any indexes related to this column
  
  2. Set BORA Code as Primary Unique Identifier:
    - Drop existing composite unique constraint if exists
    - Add UNIQUE constraint on `code_bora` column only
    - Make `code_bora` NOT NULL (required field)
  
  3. Update Constraints:
    - Remove old CHECK constraint requiring at least one code
    - Add new NOT NULL constraint on `code_bora`
  
  ## Important Notes
  - BORA code becomes the only code identifier
  - UPSERT operations will use `code_bora` as conflict target
  - All products MUST have a BORA code
*/

-- Drop existing CHECK constraint that required at least one code
ALTER TABLE products
DROP CONSTRAINT IF EXISTS check_at_least_one_code;

-- Drop any existing unique indexes on Sofia code
DROP INDEX IF EXISTS idx_products_code_sofia_unique;
DROP INDEX IF EXISTS idx_products_code_sofia;
DROP INDEX IF EXISTS idx_products_code_sofia_trgm;
DROP INDEX IF EXISTS idx_products_code_sofia_bora;

-- Drop any composite unique indexes
DROP INDEX IF EXISTS idx_products_code_bora_unique;

-- Drop the Sofia water code column
ALTER TABLE products
DROP COLUMN IF EXISTS code_sofiyska_voda;

-- Make code_bora NOT NULL (required)
ALTER TABLE products
ALTER COLUMN code_bora SET NOT NULL;

-- Add UNIQUE constraint on code_bora only
ALTER TABLE products
ADD CONSTRAINT products_code_bora_unique UNIQUE (code_bora);

-- Recreate index on code_bora for fast lookups
CREATE INDEX IF NOT EXISTS idx_products_code_bora
ON products(code_bora);

-- Recreate trigram index for fuzzy search on code_bora
CREATE INDEX IF NOT EXISTS idx_products_code_bora_trgm
ON products USING gin (code_bora gin_trgm_ops);