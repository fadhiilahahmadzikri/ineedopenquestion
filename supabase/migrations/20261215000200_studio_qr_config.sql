-- Add global QR share studio appearance configuration to singleton studio settings

alter table public.studio_appearance_settings
  add column if not exists qr_config jsonb not null default '{}'::jsonb;
