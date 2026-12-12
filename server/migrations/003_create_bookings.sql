-- Defines the receipts used by booking, cancellation and private history.
-- Applied after users and events so the referenced records already exist.
CREATE TABLE bookings (
  -- Each purchase has its own ID, including repeat purchases by the same buyer.
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Require an existing buyer so every receipt has an owner.
  user_id uuid NOT NULL REFERENCES users(id),
  -- Require an existing event; deleting that row would break purchase history.
  event_id uuid NOT NULL REFERENCES events(id),
  -- A receipt must represent at least one ticket.
  tickets integer NOT NULL CHECK (tickets > 0),
  -- Keep a nonnegative purchase price even if the admin later changes the event price.
  unit_price_minor integer NOT NULL CHECK (unit_price_minor >= 0),
  -- Compute the exact receipt total in a wider integer type to fit large purchases.
  total_minor bigint GENERATED ALWAYS AS (unit_price_minor::bigint * tickets) STORED,
  -- Timestamp the purchase at the database so clients in different zones share one instant.
  booked_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Only confirmed or cancelled receipts participate in the booking lifecycle.
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))
);
