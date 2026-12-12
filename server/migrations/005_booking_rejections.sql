-- Capacity conflicts appear in the buyer's history without creating a purchase or claiming a seat.
CREATE TABLE booking_rejections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  event_id uuid NOT NULL REFERENCES events(id),
  tickets integer NOT NULL CHECK (tickets > 0),
  attempted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX booking_rejections_user_id_idx ON booking_rejections (user_id);
