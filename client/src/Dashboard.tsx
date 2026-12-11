import { useAuthenticatedList } from "./useAuthenticatedList";

import { EventCard, type UpcomingEvent } from "./EventCard";
import { BookingForm } from "./BookingForm";

export function Dashboard({ token, signOut }: { token: string; signOut: () => void }) {
  const { items: events, error, refresh } = useAuthenticatedList<UpcomingEvent>("/api/events", token, signOut);

  return <main className="dashboard">
    <h1>Upcoming events</h1>
    {error ? <div className="notice" role="alert">Could not load events. <button className="quiet" onClick={refresh}>Try again</button></div>
      : events === null ? <p className="notice" role="status">Loading events…</p>
      : events.length === 0 ? <p className="notice">No upcoming events yet.</p>
      : <ul className="grid gap-4">{events.map(event => <EventCard key={event.id} event={event}>
          <BookingForm event={event} token={token} signOut={signOut} refresh={refresh} />
        </EventCard>)}</ul>}
  </main>;
}
