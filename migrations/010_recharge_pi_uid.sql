-- Link Pi-paid recharge orders to the paying Pi user for My Bookings.
ALTER TABLE recharge_orders ADD COLUMN IF NOT EXISTS pi_uid text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS recharge_orders_pi_uid_idx ON recharge_orders (pi_uid) WHERE pi_uid <> '';
CREATE INDEX IF NOT EXISTS recharge_orders_customer_email_idx ON recharge_orders (lower(customer_email)) WHERE customer_email <> '';
CREATE INDEX IF NOT EXISTS recharge_orders_mobile_idx ON recharge_orders (mobile);
CREATE INDEX IF NOT EXISTS bookings_email_idx ON bookings (lower(email)) WHERE email <> '';
