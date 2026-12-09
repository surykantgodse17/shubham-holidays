-- Server-side TBO search offers (never trust client prices).
CREATE TABLE IF NOT EXISTS tbo_offers (
  id text PRIMARY KEY,
  kind text NOT NULL,
  title text NOT NULL DEFAULT '',
  subtitle text NOT NULL DEFAULT '',
  amount_inr integer NOT NULL,
  net_inr integer NOT NULL DEFAULT 0,
  markup_inr integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  guests integer NOT NULL DEFAULT 1,
  nights integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tbo_offers_expires_idx ON tbo_offers (expires_at);
CREATE INDEX IF NOT EXISTS tbo_offers_kind_idx ON tbo_offers (kind);
