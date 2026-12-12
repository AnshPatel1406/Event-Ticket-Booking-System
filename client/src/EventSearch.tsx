// Collects the filters used by the upcoming-events dashboard.
// Dashboard sends the resulting query to GET /api/events/search.
import { useToast } from "./Toast";
import { useState, type FormEvent } from "react";

// Apply filters on submission so typing in a field does not reload the list.
export function EventSearch({ apply }: { apply: (query: string) => void }) {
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

  return <form role="search" aria-label="Upcoming events" onSubmit={submit}
    onReset={() => { setError(""); apply(""); notify("Filters cleared."); }}
    className="mb-6 grid gap-4 rounded-xl border border-(--line) bg-(--paper) p-5 sm:grid-cols-2 lg:grid-cols-4">
    <label>Event name<input name="name" type="search" /></label>
    <label>Filter by venue<input name="venue" type="search" /></label>
    <label>Filter by category<input name="category" type="search" /></label>
    <label>From date<input name="from" type="date" /></label>
    <label>Through date<input name="through" type="date" /></label>
    <label>Minimum price (₹)<input name="min" type="number" min="0" max="21474836.47" step="0.01" /></label>
    <label>Maximum price (₹)<input name="max" type="number" min="0" max="21474836.47" step="0.01" /></label>
    <div className="flex flex-wrap items-end gap-3">
      <button className="primary">Search events</button>
      <button type="reset" className="quiet">Clear filters</button>
    </div>
    {error && <p className="col-span-full" role="alert">{error}</p>}
  </form>;
}
