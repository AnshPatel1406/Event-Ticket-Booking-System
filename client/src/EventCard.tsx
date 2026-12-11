import { useState, type FormEvent } from "react";

export type UpcomingEvent = {
  id: string; name: string; category: string; venue: string; startsAt: string;
  seatsAvailable: number; priceMinor: number; code: string;
};

const priceFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

type EventCardProps = {
  event: UpcomingEvent;
  token: string;
  signOut: () => void;
  refresh: () => void;
};

export function EventCard({ event, token, signOut, refresh }: EventCardProps) {
  const [quantity, setQuantity] = useState("1");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  async function book(submit: FormEvent<HTMLFormElement>) {
    submit.preventDefault();
    if (pending) return;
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

  const date = new Date(event.startsAt);
  return <li className="event-card">
    <time className="date-block" dateTime={event.startsAt}>
      <span>{date.toLocaleDateString(undefined, { month: "short" })}</span>
      <strong>{date.getDate()}</strong>
    </time>
    <div className="event-detail"><span className="category">{event.category}</span>
      <h2>{event.name}</h2><p>{event.venue}</p>
      <p>{date.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</p>
    </div>
    <div className="event-price"><strong>{priceFormat.format(event.priceMinor / 100)}</strong>
      <p>{event.seatsAvailable ? `${event.seatsAvailable} ${event.seatsAvailable === 1 ? "seat" : "seats"} available` : "Sold out"}</p>
      {event.seatsAvailable > 0 && <form onSubmit={book} aria-label={`Book ${event.name}`}
        className="mt-3 flex flex-wrap items-end gap-2">
        <label>Tickets<input className="w-20" type="number" required min={1} max={event.seatsAvailable}
          value={quantity} disabled={pending} onChange={e => setQuantity(e.target.value)} /></label>
        <button className="primary" disabled={pending}>{pending ? "Booking…" : "Book tickets"}</button>
      </form>}
      {error && <p role="alert">{error}</p>}
      {confirmation && <p role="status">{confirmation}</p>}
    </div>
  </li>;
}
