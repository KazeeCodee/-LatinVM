-- One publication for both ordered lists. Only the server may read or write this row.
create table public.web_catalog (
  id smallint primary key default 1 check (id = 1),
  revision uuid not null default gen_random_uuid(),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  constraint web_catalog_shape check (
    jsonb_typeof(payload) = 'object' and payload ?& array['photos', 'works']
    and jsonb_typeof(payload->'photos') = 'array'
    and jsonb_typeof(payload->'works') = 'array'
    and jsonb_array_length(payload->'photos') <= 100
    and jsonb_array_length(payload->'works') <= 100
  )
);
alter table public.web_catalog enable row level security;
revoke all on public.web_catalog from public, anon, authenticated;

-- Isolate public web images from studio spaces and private operational data.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('web-assets', 'web-assets', true, 1400000, array['image/webp']);
