-- Add manual text input method and granular archive batch milestone tracking.
alter type public.input_method add value if not exists 'text';

alter table public.archive_batches
  add column if not exists current_stage text,
  add column if not exists milestones jsonb not null default '[]'::jsonb;
