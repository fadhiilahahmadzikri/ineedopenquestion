create index if not exists interviews_archived_tenant_idx
  on public.interviews (tenant_id)
  where status = 'archived';
