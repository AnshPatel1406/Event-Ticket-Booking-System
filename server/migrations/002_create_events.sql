CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  venue text NOT NULL,
  category text NOT NULL,
  starts_at timestamptz NOT NULL,
  price_minor integer NOT NULL CHECK (price_minor >= 0),
  seats_available integer NOT NULL CHECK (seats_available >= 0)
);
