// Collects the filters used by the upcoming-events dashboard.
// Dashboard sends the resulting query to GET /api/events/search.
import { useToast } from "./Toast";
import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./EventCard";

// Apply filters on submission so typing in a field does not reload the list.
export function EventSearch({ apply, catalog }: { apply: (query: string) => void; catalog: UpcomingEvent[] }) {
  const notify = useToast();
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (key: string) => String(data.get(key) ?? "").trim();
    const query = new URLSearchParams();
    const from = read("from"), through = read("through");
    const min = read("min"), max = read("max");
    if (from && through && from > through) {
      setError("Through date must be on or after the from date.");
      return;
    }
    if (min && max && Number(min) > Number(max)) {
      setError("Maximum price must be at least the minimum price.");
      return;
    }
    for (const key of ["name", "venue", "category"]) {
      if (read(key)) query.set(key, read(key));
    }
    if (from) query.set("from", new Date(from + "T00:00:00").toISOString());
    // Use next local midnight as the exclusive upper bound, even on a clock-change day.
    if (through) {
      const nextDay = new Date(through + "T00:00:00");
      nextDay.setDate(nextDay.getDate() + 1);
      query.set("until", nextDay.toISOString());
    }
    if (min) query.set("minPriceMinor", String(Math.round(Number(min) * 100)));
    if (max) query.set("maxPriceMinor", String(Math.round(Number(max) * 100)));
    setError("");
    apply(query.toString());
    notify(query.size ? "Search filters applied." : "Showing all upcoming events.");
  }

  function clearFilters() {
    setError("");
    apply("");
    notify("Filters cleared.");
  }

  // The full catalog keeps options available even when a search has no matches.
  function options(field: "venue" | "category") {
    const values = new Map(catalog.map(event => [event[field].toLowerCase(), event[field]]));
    return [...values.values()].sort((a, b) => a.localeCompare(b)).map(value =>
      <option key={value} value={value}>{value}</option>);
  }

  return <form id="event-search" role="search" aria-label="Upcoming events" onSubmit={submit}
    onReset={clearFilters}
    className="search-panel">
    <label>Event name<input name="name" type="search" /></label>
    <label>Filter by venue<select name="venue" onChange={e => e.currentTarget.form?.requestSubmit()}>
      <option value="">All venues</option>{options("venue")}
    </select></label>
    <label>Filter by category<select name="category" onChange={e => e.currentTarget.form?.requestSubmit()}>
      <option value="">All categories</option>{options("category")}
    </select></label>
    <div className="flex flex-wrap items-end gap-3">
      <button className="primary">Search events</button>
      <button type="reset" className="quiet">Clear filters</button>
    </div>
    <details className="col-span-full">
      <summary>Date &amp; price range</summary>
      <div className="search-ranges">
        <label>From date<input name="from" type="date" /></label>
        <label>Through date<input name="through" type="date" /></label>
        <label>Minimum price (₹)<input name="min" type="number" min="0" max="21474836.47" step="0.01" /></label>
        <label>Maximum price (₹)<input name="max" type="number" min="0" max="21474836.47" step="0.01" /></label>
      </div>
    </details>
    {error && <p className="col-span-full" role="alert">{error}</p>}
  </form>;
}
