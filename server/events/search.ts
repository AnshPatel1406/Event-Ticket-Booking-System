type Query = Record<string, unknown>;

export function searchParameters(query: Query) {
  const keys = ["name", "venue", "category", "from", "until", "minPriceMinor", "maxPriceMinor"];
  if (keys.some(key => query[key] !== undefined && typeof query[key] !== "string")) return null;
  const [name, venue, category, from, until, min, max] = keys.map(key => String(query[key] ?? "").trim() || null);
  for (const date of [from, until]) {
    if (date && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/i.test(date)
      || !Number.isFinite(Date.parse(date)))) return null;
  }
  for (const price of [min, max]) {
    if (price && (!/^\d+$/.test(price) || Number(price) > 2147483647)) return null;
  }
  if (from && until && Date.parse(from) >= Date.parse(until)) return null;
  if (min && max && Number(min) > Number(max)) return null;
  return [name, venue, category, from && new Date(from), until && new Date(until),
    min === null ? null : Number(min), max === null ? null : Number(max)];
}
