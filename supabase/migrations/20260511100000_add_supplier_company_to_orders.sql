-- Add supplier_company column to orders table
-- Stores the supplier name when a PO is generated for the order

ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS supplier_company text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.orders.supplier_company IS 'Фирма на доставчика, към когото е генерирана поръчката';
