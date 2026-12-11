import { useEffect, useState } from "react";

type UpcomingEvent = {
  id: string; name: string; category: string; venue: string; startsAt: string;
  seatsAvailable: number; priceMinor: number; code: string;
};

export function Dashboard({ token, signOut }: { token: string; signOut: () => void }) {
  const [events, setEvents] = useState<UpcomingEvent[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError(false);
      try {
        const response = await fetch("/api/events", {
          headers: { Authorization: "Bearer " + token }, signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) return signOut();
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) setEvents(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [token, signOut, attempt]);

  return <main className="dashboard">
    <h1>Upcoming events</h1>
    {error ? <div className="notice" role="alert">Could not load events. <button className="quiet" onClick={() => setAttempt(attempt + 1)}>Try again</button></div>
      : events === null ? <p className="notice" role="status">Loading events…</p>
      : events.length === 0 ? <p className="notice">No upcoming events yet.</p>
      : <ul className="grid gap-4">{events.map(event => {
        const date = new Date(event.startsAt);
        return <li key={event.id} className="event-card">
          <time className="date-block" dateTime={event.startsAt}>
            <span>{date.toLocaleDateString(undefined, { month: "short" })}</span>
            <strong>{date.getDate()}</strong>
          </time>
          <div className="event-detail"><span className="category">{event.category}</span>
            <h2>{event.name}</h2><p>{event.venue}</p>
            <p>{date.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</p>
          </div>
          <div className="event-price"><strong>{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(event.priceMinor / 100)}</strong>
            <p>{event.seatsAvailable ? `${event.seatsAvailable} seats available` : "Sold out"}</p>
          </div>
        </li>;
      })}</ul>}
  </main>;
}
