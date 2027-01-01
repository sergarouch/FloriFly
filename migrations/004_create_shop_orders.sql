create table if not exists shop_orders (
  id text primary key,
  created_at timestamptz not null default now(),
  customer_name text not null,
  customer_email text not null,
  notes text,
  items jsonb not null,
  total_usd numeric(10, 2) not null,
  demo boolean not null default true,
  email_status text not null,
  email_error text,
  client_ip_hash text
);

create index if not exists shop_orders_ip_created_idx on shop_orders (client_ip_hash, created_at);
