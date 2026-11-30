-- ShortLink schema and atomic click counter for Supabase (PostgreSQL)

create extension if not exists pgcrypto;

create table if not exists public.urls (
  id uuid primary key default gen_random_uuid(),
  short_code text not null unique,
  long_url text not null,
  clicks integer not null default 0 check (clicks >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_urls_long_url on public.urls (long_url);
create index if not exists idx_urls_created_at on public.urls (created_at desc);

alter table public.urls enable row level security;

create or replace function public.increment_url_clicks(p_code text)
returns table (
  short_code text,
  long_url text,
  clicks integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  update public.urls
  set clicks = public.urls.clicks + 1,
      updated_at = now()
  where public.urls.short_code = p_code
  returning
    public.urls.short_code,
    public.urls.long_url,
    public.urls.clicks,
    public.urls.created_at,
    public.urls.updated_at;
$$;

revoke all on function public.increment_url_clicks(text) from public, anon, authenticated;
grant execute on function public.increment_url_clicks(text) to service_role;
