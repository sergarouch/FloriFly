alter table orders add column if not exists client_ip_hash text;

create index if not exists orders_client_ip_hash_created_idx on orders (client_ip_hash, created_at);
