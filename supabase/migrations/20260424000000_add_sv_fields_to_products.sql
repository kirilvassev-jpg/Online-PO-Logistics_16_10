-- Add СВ (supplier) code and name fields to products table
ALTER TABLE products
ADD COLUMN IF NOT EXISTS code_sv TEXT,
ADD COLUMN IF NOT EXISTS name_sv TEXT;
