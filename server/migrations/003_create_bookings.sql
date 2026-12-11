CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  event_id uuid NOT NULL REFERENCES events(id),
  tickets integer NOT NULL CHECK (tickets > 0),
  unit_price_minor integer NOT NULL CHECK (unit_price_minor >= 0),
  total_minor bigint GENERATED ALWAYS AS (unit_price_minor::bigint * tickets) STORED,
  booked_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))
);
