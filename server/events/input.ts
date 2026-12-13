// Validate event form values before the events router sends them to PostgreSQL.
// Prices use paise; a free or sold-out event can have a price or seat count of zero.
export function validCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2147483647;
}

// Buying tickets or adding inventory requires at least one seat.
export function positiveQuantity(value: unknown): value is number {
  return validCount(value) && value > 0;
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Create and edit use the same six SQL parameters. Only creation also sets initial inventory.
export function eventDetails(body: Record<string, unknown> | null | undefined) {
  const { code, name, venue, category, startsAt, priceMinor } = body ?? {};
  if (!hasText(code) || !hasText(name)) return null;
  if (!hasText(venue) || !hasText(category)) return null;
  if (typeof startsAt !== "string" || !Number.isFinite(Date.parse(startsAt))) return null;
  if (!validCount(priceMinor)) return null;

  return [code.trim(), name.trim(), venue.trim(), category.trim(), new Date(startsAt), priceMinor];
}
