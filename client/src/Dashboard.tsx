import { useEffect, useState } from "react";

import { EventCard, type UpcomingEvent } from "./EventCard";
import { BookingForm } from "./BookingForm";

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
      : <ul className="grid gap-4">{events.map(event => <EventCard key={event.id} event={event}>
          <BookingForm event={event} token={token} signOut={signOut} refresh={() => setAttempt(value => value + 1)} />
        </EventCard>)}</ul>}
  </main>;
}
