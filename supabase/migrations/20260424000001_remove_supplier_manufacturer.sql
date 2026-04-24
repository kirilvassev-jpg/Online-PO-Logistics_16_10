-- Remove supplier and manufacturer columns from products table
ALTER TABLE products
DROP COLUMN IF EXISTS supplier,
DROP COLUMN IF EXISTS manufacturer;
