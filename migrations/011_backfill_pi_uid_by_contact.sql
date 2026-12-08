-- One-time backfill: attach orphan booking/recharge rows to a Pi user when they
-- share email or mobile with another row that already has pi_uid.
-- Safe to re-run; only fills empty pi_uid.

UPDATE bookings b
SET pi_uid = src.pi_uid
FROM (
  SELECT DISTINCT ON (lower(trim(email)))
    lower(trim(email)) AS email_key,
    pi_uid
  FROM bookings
  WHERE pi_uid <> ''
    AND email <> ''
    AND lower(trim(email)) NOT LIKE '%@%.local'
  ORDER BY lower(trim(email)), created_at DESC
) src
WHERE (b.pi_uid IS NULL OR b.pi_uid = '')
  AND lower(trim(b.email)) = src.email_key;

UPDATE recharge_orders r
SET pi_uid = src.pi_uid
FROM (
  SELECT DISTINCT ON (lower(trim(customer_email)))
    lower(trim(customer_email)) AS email_key,
    pi_uid
  FROM recharge_orders
  WHERE pi_uid <> ''
    AND customer_email <> ''
    AND lower(trim(customer_email)) NOT LIKE '%@%.local'
  ORDER BY lower(trim(customer_email)), created_at DESC
) src
WHERE (r.pi_uid IS NULL OR r.pi_uid = '')
  AND lower(trim(r.customer_email)) = src.email_key;

UPDATE recharge_orders r
SET pi_uid = src.pi_uid
FROM (
  SELECT DISTINCT ON (mobile)
    mobile,
    pi_uid
  FROM recharge_orders
  WHERE pi_uid <> ''
    AND mobile ~ '^[6-9][0-9]{9}$'
  ORDER BY mobile, created_at DESC
) src
WHERE (r.pi_uid IS NULL OR r.pi_uid = '')
  AND r.mobile = src.mobile;

UPDATE recharge_orders r
SET pi_uid = src.pi_uid
FROM (
  SELECT DISTINCT ON (lower(trim(email)))
    lower(trim(email)) AS email_key,
    pi_uid
  FROM bookings
  WHERE pi_uid <> ''
    AND email <> ''
  ORDER BY lower(trim(email)), created_at DESC
) src
WHERE (r.pi_uid IS NULL OR r.pi_uid = '')
  AND lower(trim(r.customer_email)) = src.email_key;

UPDATE bookings b
SET pi_uid = src.pi_uid
FROM (
  SELECT DISTINCT ON (lower(trim(customer_email)))
    lower(trim(customer_email)) AS email_key,
    pi_uid
  FROM recharge_orders
  WHERE pi_uid <> ''
    AND customer_email <> ''
  ORDER BY lower(trim(customer_email)), created_at DESC
) src
WHERE (b.pi_uid IS NULL OR b.pi_uid = '')
  AND lower(trim(b.email)) = src.email_key;
