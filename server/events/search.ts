// Validates dashboard search filters before they reach SQL.
// Both listing routes use the same query so sold-out shows remain discoverable until they start.
import type { Pool } from "pg";

type Query = Record<string, unknown>;

// Require a timezone so a date means the same instant on the browser and database hosts.
const timestampWithZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/i;

function validTimestamp(value: string | null) {
  return value === null || (timestampWithZone.test(value) && Number.isFinite(Date.parse(value)));
}

function validPrice(value: string | null) {
  return value === null || (/^\d+$/.test(value) && Number(value) <= 2147483647);
}

// Keep this order aligned with the seven SQL placeholders; null means no bound or filter.
export function searchParameters(query: Query) {
  const keys = ["name", "venue", "category", "from", "until", "minPriceMinor", "maxPriceMinor"];
  // Repeated parameters may arrive as arrays. Accept a single text value per filter.
  for (const key of keys) {
    if (query[key] !== undefined && typeof query[key] !== "string") return null;
  }
  const [name, venue, category, from, until, min, max] = keys.map(key => String(query[key] ?? "").trim() || null);
  if (!validTimestamp(from) || !validTimestamp(until)) return null;
  if (!validPrice(min) || !validPrice(max)) return null;
  // Date ranges exclude the ending instant, while price ranges include both endpoints.
  if (from && until && Date.parse(from) >= Date.parse(until)) return null;
  if (min && max && Number(min) > Number(max)) return null;
  return [
    name, venue, category,
    from === null ? null : new Date(from),
    until === null ? null : new Date(until),
    min === null ? null : Number(min),
    max === null ? null : Number(max),
  ];
}

// Name and venue allow partial matches; category must match the whole value.
export async function listUpcomingEvents(pool: Pool, params: (string | Date | number | null)[]) {
  const result = await pool.query(
    `SELECT id, code, name, venue, category, starts_at AS "startsAt",
            price_minor AS "priceMinor", seats_available AS "seatsAvailable"
     FROM events
     WHERE archived_at IS NULL AND starts_at > CURRENT_TIMESTAMP
       AND ($1::text IS NULL OR strpos(lower(name), lower($1)) > 0)
       AND ($2::text IS NULL OR strpos(lower(venue), lower($2)) > 0)
       AND ($3::text IS NULL OR lower(category) = lower($3))
       AND ($4::timestamptz IS NULL OR starts_at >= $4)
       AND ($5::timestamptz IS NULL OR starts_at < $5)
       AND ($6::integer IS NULL OR price_minor >= $6)
       AND ($7::integer IS NULL OR price_minor <= $7)
     ORDER BY starts_at, id`, params,
  );
  return result.rows;
}
