-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Add actual_delivery_date to orders
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS actual_delivery_date date;

COMMENT ON COLUMN public.orders.actual_delivery_date IS 'Реална дата на доставка (попълва се от логистиката)';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Create order_status_history table
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status   text NOT NULL DEFAULT '',
  to_status     text NOT NULL,
  changed_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_name text NOT NULL DEFAULT '',
  changed_at    timestamptz NOT NULL DEFAULT now(),
  note          text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id
  ON public.order_status_history(order_id);

CREATE INDEX IF NOT EXISTS idx_order_status_history_changed_at
  ON public.order_status_history(changed_at DESC);

COMMENT ON TABLE public.order_status_history IS 'Одитна история на смените на статус на заявките';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. RLS policies for order_status_history
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- Admin and logistics can read all history
CREATE POLICY "Logistics and admin can read all status history"
  ON public.order_status_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role IN ('admin', 'logistics', 'warehouse')
    )
  );

-- Users can read history for their own orders
CREATE POLICY "Users can read status history for own orders"
  ON public.order_status_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_status_history.order_id
        AND orders.user_id = auth.uid()
    )
  );

-- Logistics and admin can insert history records
CREATE POLICY "Logistics and admin can insert status history"
  ON public.order_status_history
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role IN ('admin', 'logistics')
    )
  );
