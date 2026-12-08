-- Optional customer email for recharge confirmation / status mails
ALTER TABLE recharge_orders
  ADD COLUMN IF NOT EXISTS customer_email text NOT NULL DEFAULT '';
