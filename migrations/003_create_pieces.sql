create table if not exists pieces (
  id text primary key,
  slug text not null unique,
  name text not null,
  kind text not null,
  description text not null,
  price_usd numeric(10, 2) not null,
  published boolean not null default true,
  params jsonb not null,
  model_name text not null,
  model_bytes bytea not null,
  preview_mesh bytea not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists admin_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists pieces_published_updated_idx on pieces (published, updated_at desc);
