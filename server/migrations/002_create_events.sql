-- Defines the event catalog and live inventory used by the dashboard.
-- Applied after the account table by the migration runner.
CREATE TABLE events (
  -- Use a stable ID for bookings even when an admin edits the public event code.
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Codes uniquely identify listings and cannot collide during creation or edits.
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  venue text NOT NULL,
  category text NOT NULL,
  -- Store an instant with timezone awareness so the booking deadline is unambiguous.
  starts_at timestamptz NOT NULL,
  -- Store nonnegative prices in paise to avoid rounding currency in the database.
  price_minor integer NOT NULL CHECK (price_minor >= 0),
  -- Inventory cannot fall below zero, including during concurrent purchases.
  seats_available integer NOT NULL CHECK (seats_available >= 0)
);
