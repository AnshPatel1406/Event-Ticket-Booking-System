// Brings upcoming events, filters and management controls onto one screen.
// App supplies the session; the events API supplies the list and allowed operations.
import { useState } from "react";
import { EventForm } from "./EventForm";
import { EventSearch } from "./EventSearch";
import { DeleteEvent } from "./DeleteEvent";
import { AddSeatsForm } from "./AddSeatsForm";
import { useAuthenticatedList } from "./useAuthenticatedList";

import { EventCard, type UpcomingEvent } from "./EventCard";
import { BookingForm } from "./BookingForm";

// Load GET /api/events or its search endpoint for the signed-in user.
export function Dashboard({ token, signOut }: { token: string; signOut: () => void }) {
  const [query, setQuery] = useState("");
  const path = query ? "/api/events/search?" + query : "/api/events";
  const { items: events, headers, error, refresh } = useAuthenticatedList<UpcomingEvent>(path, token, signOut);
  // Allow controls visibility; each write is still authorized independently by the API.
  const canManage = headers?.get("Allow")?.split(/,\s*/).includes("POST");
  // One editor handles both a blank new event and an existing listing with live inventory.
  const [editor, setEditor] = useState<UpcomingEvent | "create" | null>(null);
  const [notice, setNotice] = useState("");
  function openEditor(target: UpcomingEvent | "create") {
    setNotice("");
    setEditor(target);
  }

  // Reload the active search after changes so seat counts and matches come from the database.
  function eventListChanged(message: string) {
    setNotice(message);
    setEditor(null);
    refresh();
  }

  return <main className="dashboard">
    <h1>Upcoming events</h1>
    <EventSearch apply={setQuery} />
    {canManage && <div className="mb-5">
      {editor ? <EventForm key={editor === "create" ? "create" : editor.id}
        event={editor === "create" ? undefined : editor} token={token} signOut={signOut}
        close={() => setEditor(null)}
        saved={() => eventListChanged(editor === "create" ? "Event created." : "Event updated.")}
      /> : <button className="primary" onClick={() => openEditor("create")}>Create event</button>}
      {notice && <p role="status">{notice}</p>}
    </div>}
    {error ? <div className="notice" role="alert">Could not load events. <button className="quiet" onClick={refresh}>Try again</button></div>
      : events === null ? <p className="notice" role="status">Loading events…</p>
      : events.length === 0 ? <p className="notice">{query ? "No upcoming events match your filters." : "No upcoming events yet."}</p>
      : <ul className="grid gap-4">{events.map(event => <EventCard key={event.id} event={event}>
          <BookingForm event={event} token={token} signOut={signOut} refresh={refresh} />
          {canManage && !editor && <div className="mt-3 flex flex-wrap gap-4">
            <AddSeatsForm event={event} token={token} signOut={signOut}
              onAdded={() => eventListChanged(`Seats added to ${event.name}.`)} />
            <button className="quiet" onClick={() => openEditor(event)}>Edit event</button>
            <DeleteEvent event={event} token={token} signOut={signOut}
              onDeleted={() => eventListChanged(`${event.name} removed from upcoming events.`)} />
          </div>}
        </EventCard>)}</ul>}
  </main>;
}
