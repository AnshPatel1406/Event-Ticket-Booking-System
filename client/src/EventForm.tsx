import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./EventCard";

function localStart(instant: string) {
  const date = new Date(instant);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, -1);
}

export function EventForm({ event, token, signOut, close, saved }: {
  event?: UpcomingEvent; token: string; signOut: () => void; close: () => void; saved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    const value = (name: string) => String(fields.get(name));
    const localTime = value("startsAt");
    const startsAt = new Date(localTime);
    // Preserve the original instant when editing during a repeated daylight-saving hour.
    const originalLocal = event && localStart(event.startsAt);
    const sameTime = originalLocal && new Date(originalLocal).getTime() === startsAt.getTime();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(event ? "/api/events/" + event.id : "/api/events", {
        method: event ? "PUT" : "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({
          code: value("code"), name: value("name"), venue: value("venue"), category: value("category"),
          startsAt: sameTime ? event?.startsAt : startsAt.toISOString(),
          priceMinor: Math.round(Number(value("price")) * 100),
          ...(event ? {} : { seatsAvailable: Number(value("seats")) }),
        }),
      });
      if (response.status === 401) return signOut();
      if (!response.ok) {
        const problem = await response.json();
        setError(problem.error || "Could not save the event.");
        return;
      }
      saved();
    } catch {
      setError("Could not confirm the save. Check the event list before retrying.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="rounded-xl border border-(--line) bg-(--paper) p-5">
    <h2 className="mb-4 text-2xl">{event ? "Edit event" : "Create event"}</h2>
    <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
      <label>Code<input autoFocus name="code" defaultValue={event?.code} required /></label>
      <label>Name<input name="name" defaultValue={event?.name} required /></label>
      <label>Venue<input name="venue" defaultValue={event?.venue} required /></label>
      <label>Category<input name="category" defaultValue={event?.category} required /></label>
      <label>Starts at<input name="startsAt" type="datetime-local" step="any"
        defaultValue={event && localStart(event.startsAt)} required /></label>
      <label>Ticket price (₹)<input name="price" type="number" min="0" max="21474836.47" step="0.01"
        defaultValue={event && (event.priceMinor / 100).toFixed(2)} required /></label>
      {!event && <label>Available seats<input name="seats" type="number" min="0" max="2147483647" required /></label>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <div className="mt-4 flex gap-4">
      <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save event"}</button>
      <button type="button" className="quiet" disabled={busy} onClick={close}>Cancel</button>
    </div>
  </form>;
}
