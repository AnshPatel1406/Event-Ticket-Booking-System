// Adds inventory from the admin controls on a dashboard card.
// Posts the requested increment to /api/events/:id/add-seats.
import { useToast } from "./Toast";
import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./EventCard";

type AddSeatsFormProps = {
  event: UpcomingEvent;
  token: string;
  signOut: () => void;
  onAdded: () => void;
};

// Use the event ID from the list; ask the dashboard to refresh after a successful increment.
export function AddSeatsForm({ event, token, signOut, onAdded }: AddSeatsFormProps) {
  const [quantity, setQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const notify = useToast();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // An increment submitted twice would add seats twice.
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/events/${event.id}/add-seats`, {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ seats: Number(quantity) }),
      });
      if (response.status === 401) return signOut();
      if (!response.ok) {
        const problem = await response.json();
        notify(problem.error || "Could not add seats.", "error");
        return;
      }
      setQuantity("");
      onAdded();
    } catch {
      notify("Could not confirm the addition. Refresh the dashboard before retrying.", "error");
    } finally {
      setBusy(false);
    }
  }
  return <form aria-label={`Add seats to ${event.name}`} onSubmit={submit}
    className="flex w-full flex-wrap items-end gap-2">
    <label>Seats to add<input className="w-24" type="number" min="1" step="1" max="2147483647" required
      disabled={busy} value={quantity} onChange={e => setQuantity(e.target.value)} /></label>
    <button className="quiet" disabled={busy}>{busy ? "Adding…" : "Add seats"}</button>
  </form>;
}
