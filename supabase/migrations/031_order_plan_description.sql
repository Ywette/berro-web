alter table public.orders
  add column if not exists plan_description text;
