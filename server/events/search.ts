// Validates dashboard search filters before they reach SQL.
// The events router binds the resulting values to its upcoming-events query.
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
  if (keys.some(key => query[key] !== undefined && typeof query[key] !== "string")) return null;
  const [name, venue, category, from, until, min, max] = keys.map(key => String(query[key] ?? "").trim() || null);
  if (![from, until].every(validTimestamp) || ![min, max].every(validPrice)) return null;
  // Date ranges exclude the ending instant, while price ranges include both endpoints.
  if (from && until && Date.parse(from) >= Date.parse(until)) return null;
  if (min && max && Number(min) > Number(max)) return null;
  return [name, venue, category, from && new Date(from), until && new Date(until),
    min === null ? null : Number(min), max === null ? null : Number(max)];
}
