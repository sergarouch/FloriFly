create table if not exists orders (
  id text primary key,
  created_at timestamptz not null default now(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  notes text,
  piece text not null,
  metal text not null,
  design jsonb not null,
  volume_mm3 double precision,
  weight_g double precision,
  stl bytea,
  email_status text not null,
  email_error text
);

create index if not exists orders_email_created_idx on orders (customer_email, created_at desc);
