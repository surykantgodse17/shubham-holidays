-- DTH recharge: service_type + optional customer contact mobile (VC/subscriber stays in mobile column)
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS service_type text NOT NULL DEFAULT 'mobile';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS customer_mobile text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS recharge_orders_service_type_idx ON recharge_orders (service_type);
