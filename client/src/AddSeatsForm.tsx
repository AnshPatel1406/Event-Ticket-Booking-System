// Adds inventory from the admin controls on a dashboard card.
// Posts the requested increment to /api/events/:id/add-seats.
import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./EventCard";

// Use the event ID from the list; ask the dashboard to refresh after a successful increment.
export function AddSeatsForm({ event, token, signOut, onAdded }: {
  event: UpcomingEvent; token: string; signOut: () => void; onAdded: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // An increment submitted twice would add seats twice.
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/events/${event.id}/add-seats`, {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ seats: Number(quantity) }),
      });
      if (response.status === 401) return signOut();
      if (!response.ok) {
        const problem = await response.json();
        setError(problem.error || "Could not add seats.");
        return;
      }
      setQuantity("");
      onAdded();
    } catch {
      setError("Could not confirm the addition. Refresh the dashboard before retrying.");
    } finally {
      setBusy(false);
    }
  }
  return <form aria-label={`Add seats to ${event.name}`} onSubmit={submit}
    className="flex w-full flex-wrap items-end gap-2">
    <label>Seats to add<input className="w-24" type="number" min="1" step="1" max="2147483647" required
      disabled={busy} value={quantity} onChange={e => setQuantity(e.target.value)} /></label>
    <button className="quiet" disabled={busy}>{busy ? "Adding…" : "Add seats"}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
