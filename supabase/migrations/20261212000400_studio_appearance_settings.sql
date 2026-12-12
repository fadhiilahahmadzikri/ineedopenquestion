-- Global appearance configuration (mascot + dashboard dithering) shared across accounts

create table if not exists public.studio_appearance_settings (
  id                       smallint primary key default 1 check (id = 1),
  mascot_config            jsonb not null default '{}'::jsonb,
  dither_config            jsonb not null default '{}'::jsonb,
  updated_by_clerk_user_id text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

insert into public.studio_appearance_settings (id, mascot_config, dither_config)
values (1, '{}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;

alter table public.studio_appearance_settings enable row level security;
revoke all on public.studio_appearance_settings from public, anon, authenticated;
