// Books tickets from an upcoming event card on the dashboard.
// Posts to /api/events/:id/book and refreshes availability after a purchase or conflict.
import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./EventCard";
import { useBeforeStart } from "./useBeforeStart";

type BookingFormProps = {
  event: UpcomingEvent;
  token: string;
  signOut: () => void;
  refresh: () => void;
};

// Use the event start time and inventory from the list to decide when booking is open.
export function BookingForm({ event, token, signOut, refresh }: BookingFormProps) {
  const start = Date.parse(event.startsAt);
  const beforeStart = useBeforeStart(start, true);
  const [quantity, setQuantity] = useState("1");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  async function book(submit: FormEvent<HTMLFormElement>) {
    submit.preventDefault();
    // Check the clock again on click in case a background tab delayed the deadline timer.
    if (pending || Date.now() >= start) return;
    setPending(true);
    setError("");
    setConfirmation("");
    const tickets = Number(quantity);
    try {
      const response = await fetch(`/api/events/${event.id}/book`, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ tickets }),
      });
      if (response.status === 401) return signOut();
      if (!response.ok) {
        const problem = await response.json();
        setError(problem.error || "Could not book tickets.");
        // Another buyer may have claimed the last seat since the card was loaded.
        if (response.status === 409) refresh();
        return;
      }
      setQuantity("1");
      setConfirmation(`Booked ${tickets} ${tickets === 1 ? "ticket" : "tickets"}.`);
      refresh();
    } catch {
      setError("Could not confirm the booking. Check your bookings before trying again.");
    } finally {
      setPending(false);
    }
  }

  return <>
    {/* A deadline can pass while the card stays open; sold-out events have no quantity form. */}
    {!beforeStart && <p role="status">Booking closed. This event has started.</p>}
    {beforeStart && event.seatsAvailable > 0 && <form onSubmit={book} aria-label={`Book ${event.name}`}
      className="mt-3 flex flex-wrap items-end gap-2">
      <label>Tickets<input className="w-20" type="number" required min={1} max={event.seatsAvailable}
        value={quantity} disabled={pending} onChange={e => setQuantity(e.target.value)} /></label>
      <button className="primary" disabled={pending}>{pending ? "Booking…" : "Book tickets"}</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    {confirmation && <p role="status">{confirmation}</p>}
  </>;
}
