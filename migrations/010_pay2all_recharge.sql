-- Pay2All prepaid recharge tracking (idempotent client_id + provider status).
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS circle text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_client_id text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_txn_id text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_order_id text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_utr text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_provider_id integer;
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_last_status_id integer;
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_last_message text NOT NULL DEFAULT '';
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pay2all_submitted_at timestamptz;
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS refund_pending boolean NOT NULL DEFAULT false;
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS refund_marked_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS recharge_orders_pay2all_client_id_uq
  ON recharge_orders (pay2all_client_id)
  WHERE pay2all_client_id <> '';
