// Collects event details for admin creation or editing on the dashboard.
// Uses POST /api/events to create and PUT /api/events/:id to edit.
import { useToast } from "./Toast";
import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./EventCard";

type EventFormProps = {
  event?: UpcomingEvent;
  token: string;
  signOut: () => void;
  close: () => void;
  saved: () => void;
};

// A local date input expects wall-clock digits without a UTC offset.
function localStart(instant: string) {
  const date = new Date(instant);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, -1);
}

// Convert rupees to integer paise for exact stored prices; only creation sets initial stock.
function eventPayload(fields: FormData, event?: UpcomingEvent) {
  const value = (name: string) => String(fields.get(name));
  const localTime = new Date(value("startsAt"));
  // An unchanged local time can refer to two instants during the autumn clock change.
  const unchangedTime = event && new Date(localStart(event.startsAt)).getTime() === localTime.getTime();
  const details = {
    code: value("code"), name: value("name"), venue: value("venue"), category: value("category"),
    startsAt: unchangedTime ? event.startsAt : localTime.toISOString(),
    priceMinor: Math.round(Number(value("price")) * 100),
  };
  if (event) return details;
  return { ...details, seatsAvailable: Number(value("seats")) };
}

// Prefill an existing event for edits; a blank form creates a new listing.
export function EventForm({ event, token, signOut, close, saved }: EventFormProps) {
  const [busy, setBusy] = useState(false);
  const notify = useToast();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const response = await fetch(event ? "/api/events/" + event.id : "/api/events", {
        method: event ? "PUT" : "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify(eventPayload(fields, event)),
      });
      if (response.status === 401) return signOut();
      if (!response.ok) {
        const problem = await response.json();
        notify(problem.error || "Could not save the event.", "error");
        return;
      }
      saved();
    } catch {
      notify("Could not confirm the save. Check the event list before retrying.", "error");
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
    <div className="mt-4 flex gap-4">
      <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save event"}</button>
      <button type="button" className="quiet" disabled={busy} onClick={close}>Cancel</button>
    </div>
  </form>;
}
