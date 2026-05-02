-- Add direction column to orders table
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT '';
