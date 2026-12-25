alter table public.orders
  add column if not exists marketing_consent boolean not null default false;
