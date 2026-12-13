// Confirms removal of an event from the admin dashboard.
// Sends DELETE /api/events/:id; receipts keep their archived event.
import { useToast } from "./Toast";
import { useState } from "react";
import type { UpcomingEvent } from "./EventCard";

type DeleteEventProps = {
  event: UpcomingEvent;
  token: string;
  signOut: () => void;
  onDeleted: () => void;
};

// Keep confirmation on the selected card so the admin can identify the affected event.
export function DeleteEvent({ event, token, signOut, onDeleted }: DeleteEventProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/events/" + event.id, {
        method: "DELETE", headers: { Authorization: "Bearer " + token },
      });
      if (response.status === 401) return signOut();
      // A missing event is already off the list, so refresh even after a 404.
      if (!response.ok && response.status !== 404) {
        const problem = await response.json();
        notify(problem.error || "Could not delete the event.", "error");
        return;
      }
      onDeleted();
      setConfirming(false);
    } catch {
      notify("Could not confirm deletion. Refresh the dashboard to check the event.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!confirming) return <button className="quiet" onClick={() => setConfirming(true)}>Delete event</button>;
  return <div className="grid gap-2">
    <p>Delete {event.name} from upcoming events? Existing bookings will stay in My Bookings.</p>
    <div className="flex flex-wrap gap-4">
      <button className="quiet" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Confirm delete"}</button>
      <button className="quiet" disabled={busy} onClick={() => setConfirming(false)}>Keep event</button>
    </div>
  </div>;
}
