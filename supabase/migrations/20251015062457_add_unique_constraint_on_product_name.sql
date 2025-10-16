/*
  # Add UNIQUE constraint on product name

  ## Overview
  This migration adds a UNIQUE constraint on the `name` column in the `products` table.
  This is critical for UPSERT operations to work correctly.

  ## Changes Made
  
  1. UNIQUE Constraint:
    - Added UNIQUE constraint on `name` column
    - Ensures each product name is unique in the database
    - Enables UPSERT operations with ON CONFLICT (name)
  
  2. Data Integrity:
    - Before adding constraint, checks for and removes duplicate names
    - Keeps the most recently created record for each duplicate name
  
  ## Important Notes
  - Product names must be unique across the entire table
  - UPSERT operations will use `name` as the conflict target
  - Import process will update existing products by matching name
*/

-- First, check for duplicates and remove them (keep the newest)
DELETE FROM products a
USING products b
WHERE a.id < b.id
AND a.name = b.name;

-- Add UNIQUE constraint on name column
ALTER TABLE products
ADD CONSTRAINT products_name_unique UNIQUE (name);