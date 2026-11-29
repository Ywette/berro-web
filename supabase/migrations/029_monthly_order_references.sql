begin;

-- Block new orders while counting this month's existing orders and installing the trigger.
lock table public.orders in share row exclusive mode;

create table public.order_monthly_counters (
  order_month date primary key,
  last_number bigint not null check (last_number > 0)
);

alter table public.order_monthly_counters enable row level security;
revoke all on public.order_monthly_counters from public, anon, authenticated;

insert into public.order_monthly_counters (order_month, last_number)
select date_trunc('month', created_at at time zone 'Europe/Riga')::date, count(*)
from public.orders
group by 1;

create function public.assign_monthly_order_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_month date;
  booking_number text;
begin
  booking_month := date_trunc('month', new.created_at at time zone 'Europe/Riga')::date;

  insert into public.order_monthly_counters as counter (order_month, last_number)
  values (booking_month, 1)
  on conflict (order_month) do update
    set last_number = counter.last_number + 1
  returning last_number::text into booking_number;

  new.reference := 'ORD-' || lpad(booking_number, greatest(2, length(booking_number)), '0')
    || to_char(booking_month, 'MMYY');
  return new;
end;
$$;

revoke execute on function public.assign_monthly_order_reference() from public, anon, authenticated;

create trigger assign_monthly_order_reference
before insert on public.orders
for each row execute function public.assign_monthly_order_reference();

commit;
