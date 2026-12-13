// Brings upcoming events, filters and management controls onto one screen.
// App supplies the session; the events API supplies the list and allowed operations.
import { useToast } from "./Toast";
import { useState } from "react";
import { EventForm } from "./EventForm";
import { EventSearch } from "./EventSearch";
import { DeleteEvent } from "./DeleteEvent";
import { AddSeatsForm } from "./AddSeatsForm";
import { useAuthenticatedList } from "./useAuthenticatedList";

import { EventCard, type UpcomingEvent } from "./EventCard";
import { BookingForm } from "./BookingForm";

// Admin controls belong to one event; the dashboard reloads the list after a change.
function ManageEvent({ event, token, signOut, onEdit, onChanged }: {
  event: UpcomingEvent;
  token: string;
  signOut: () => void;
  onEdit: () => void;
  onChanged: (message: string) => void;
}) {
  return <details className="manage-event">
    <summary>Manage event</summary>
    <div className="manage-actions">
      <button className="quiet" onClick={onEdit}>Edit event</button>
      <AddSeatsForm event={event} token={token} signOut={signOut}
        onAdded={() => onChanged(`Seats added to ${event.name}.`)} />
      <div className="manage-delete">
        <DeleteEvent event={event} token={token} signOut={signOut}
          onDeleted={() => onChanged(`${event.name} removed from upcoming events.`)} />
      </div>
    </div>
  </details>;
}

// Load GET /api/events or its search endpoint for the signed-in user.
export function Dashboard({ token, signOut }: { token: string; signOut: () => void }) {
  const [query, setQuery] = useState("");
  const path = query ? "/api/events/search?" + query : "/api/events";
  // Keep dropdown choices available even when a combination returns no shows.
  const [catalog, setCatalog] = useState<UpcomingEvent[]>([]);
  const { items, headers, error, refresh } = useAuthenticatedList<UpcomingEvent>(
    path, token, signOut, query ? undefined : setCatalog,
  );
  // The API accepts partial venue searches; a dropdown selection identifies one venue.
  const venue = new URLSearchParams(query).get("venue");
  const events = items && venue ? items.filter(event => event.venue.toLowerCase() === venue.toLowerCase()) : items;
  // Allow controls visibility; each write is still authorized independently by the API.
  const canManage = headers?.get("Allow")?.split(/,\s*/).includes("POST");
  // One editor handles both a blank new event and an existing listing with live inventory.
  const [editor, setEditor] = useState<UpcomingEvent | "create" | null>(null);
  const notify = useToast();
  // Reload the active search after changes so seat counts and matches come from the database.
  function eventListChanged(message: string) {
    notify(message);
    setEditor(null);
    refresh();
  }

  let results;
  if (error) {
    results = <div className="notice" role="alert">Could not load events. <button className="quiet" onClick={refresh}>Try again</button></div>;
  } else if (events === null) {
    results = <p className="notice" role="status">Loading events…</p>;
  } else if (events.length === 0 && query) {
    results = <section className="notice search-empty">
      <h2 role="status">No shows match these filters.</h2>
      <p>Try another venue or category, or widen your date and price ranges.</p>
      <button type="reset" form="event-search" className="quiet">Show all events</button>
    </section>;
  } else if (events.length === 0) {
    results = <p className="notice">No upcoming events yet.</p>;
  } else {
    results = <ul className="grid gap-4">{events.map(event =>
      <EventCard key={event.id} event={event}>
        <BookingForm event={event} token={token} signOut={signOut} refresh={refresh} />
        {canManage && !editor && <ManageEvent event={event} token={token} signOut={signOut}
          onEdit={() => setEditor(event)} onChanged={eventListChanged} />}
      </EventCard>
    )}</ul>;
  }

  return <main className="dashboard">
    <h1>Upcoming events</h1>
    <EventSearch apply={setQuery} catalog={catalog} />
    {canManage && <div className="mb-5">
      {editor ? <EventForm key={editor === "create" ? "create" : editor.id}
        event={editor === "create" ? undefined : editor} token={token} signOut={signOut}
        close={() => setEditor(null)}
        saved={() => eventListChanged(editor === "create" ? "Event created." : "Event updated.")}
      /> : <button className="primary" onClick={() => setEditor("create")}>Create event</button>}
    </div>}
    {results}
  </main>;
}
