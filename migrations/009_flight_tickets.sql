-- Confirmed ticket PDF storage for Pi-paid flight orders (admin upload → customer download by booking_id).
-- Numbered 009 on Testnet 02 because 006 is a2u_payouts there.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS ticket_pdf bytea;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS ticket_filename text NOT NULL DEFAULT '';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS ticket_content_type text NOT NULL DEFAULT 'application/pdf';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS ticket_uploaded_at timestamptz;
