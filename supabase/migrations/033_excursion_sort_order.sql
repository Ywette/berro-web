-- Staff-defined order of the excursion list. Rows without a position follow, by title.
alter table public.excursions
  add column if not exists sort_order integer;
