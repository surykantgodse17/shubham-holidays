-- BBPS bill payment + FASTag (same recharge_orders table; service_type bill|fastag)
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_category text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_biller_id text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_reference_id text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_params_json text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_fetch_amount text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_customer_name text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_bill_number text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_due_date text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS bbps_payment_by text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS recharge_orders_bbps_category_idx
  ON recharge_orders (bbps_category)
  WHERE bbps_category <> '';
