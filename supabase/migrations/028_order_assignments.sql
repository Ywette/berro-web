alter table public.orders
  add column if not exists assignments jsonb;

-- Existing orders with a null value keep using their original assignment columns.
