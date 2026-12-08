create table if not exists public.kanban_columns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.kanban_items (
  id uuid primary key default gen_random_uuid(),
  column_id uuid not null references public.kanban_columns (id) on delete cascade,
  title text not null,
  description text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists kanban_items_column_position_idx
  on public.kanban_items (column_id, position);

alter table public.kanban_columns enable row level security;
alter table public.kanban_items enable row level security;
