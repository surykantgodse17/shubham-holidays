-- Prepaid recharge orders (UPI / Pi) with sequential Order No. from 1001
CREATE SEQUENCE IF NOT EXISTS recharge_order_no_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS recharge_orders (
  id text PRIMARY KEY,
  order_no integer NOT NULL UNIQUE DEFAULT nextval('recharge_order_no_seq'),
  mobile text NOT NULL,
  company text NOT NULL,
  amount_inr integer NOT NULL,
  payment_method text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  transaction_id text NOT NULL DEFAULT '',
  screenshot bytea,
  screenshot_filename text,
  screenshot_content_type text,
  pi_payment_id text NOT NULL DEFAULT '',
  pi_txid text NOT NULL DEFAULT '',
  is_new boolean NOT NULL DEFAULT true,
  notify_email_sent boolean NOT NULL DEFAULT false,
  notify_whatsapp_sent boolean NOT NULL DEFAULT false,
  notify_error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS recharge_orders_status_idx ON recharge_orders (status);
CREATE INDEX IF NOT EXISTS recharge_orders_created_at_idx ON recharge_orders (created_at DESC);
CREATE INDEX IF NOT EXISTS recharge_orders_is_new_idx ON recharge_orders (is_new) WHERE is_new = true;
