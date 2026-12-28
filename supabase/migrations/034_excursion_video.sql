-- Optional YouTube video shown on the excursion page.
alter table public.excursions
  add column if not exists video_url text;
