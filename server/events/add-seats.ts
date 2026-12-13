// Increases event inventory without exceeding the database's seat limit.
// Called by the admin add-seats route; shares the event row lock with bookings.
import type { Pool } from "pg";

// Reserve room for future cancellations as well as currently available seats.
export async function addSeats(pool: Pool, eventId: string, seats: number) {
  const client = await pool.connect();
  try {
    // Keep the row lock until the capacity check and inventory update finish together.
    await client.query("BEGIN");
    const event = await client.query(
      `SELECT id FROM events
       WHERE archived_at IS NULL
         AND id = CASE WHEN pg_input_is_valid($1, 'uuid') THEN $1::uuid END
       FOR UPDATE`,
      [eventId],
    );
    if (!event.rowCount) {
      await client.query("ROLLBACK");
      return { status: 404, body: { error: "Event not found." } };
    }
    // Count confirmed tickets too: returning every ticket must still fit the seat column.
    const updated = await client.query(
      `UPDATE events SET seats_available = seats_available + $2::int
       WHERE id = $1 AND starts_at > clock_timestamp()
         AND seats_available::bigint + $2::int + (
           SELECT COALESCE(SUM(tickets), 0)
           FROM bookings WHERE event_id = $1 AND status = 'confirmed'
         ) <= 2147483647
       RETURNING seats_available AS "seatsAvailable"`,
      [eventId, seats],
    );
    await client.query("COMMIT");
    if (!updated.rowCount) {
      return { status: 409, body: { error: "The event has started or the addition exceeds its seat limit." } };
    }
    return { status: 200, body: updated.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
