// Displays one event from the dashboard's upcoming-events response.
// Dashboard supplies the booking and management controls as children.
import { type ReactNode } from "react";

export type UpcomingEvent = {
  id: string; name: string; category: string; venue: string; startsAt: string;
  seatsAvailable: number; priceMinor: number; code: string;
};

const priceFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

// Display API prices in rupees and start times in the viewer's local timezone.
export function EventCard({ event, children }: { event: UpcomingEvent; children: ReactNode }) {
  const date = new Date(event.startsAt);
  const startTime = date.toLocaleString(undefined, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  });
  let availability = "Sold out";
  if (event.seatsAvailable) {
    const unit = event.seatsAvailable === 1 ? "seat" : "seats";
    availability = `${event.seatsAvailable} ${unit} available`;
  }

  return <li className="event-card">
    <time className="date-block" dateTime={event.startsAt}>
      <span>{date.toLocaleDateString(undefined, { month: "short" })}</span>
      <strong>{date.getDate()}</strong>
    </time>
    <div className="event-detail"><span className="category">{event.category}</span>
      <h2>{event.name}</h2><p>{event.venue}</p>
      <p>{startTime}</p>
    </div>
    <div className="event-price"><strong>{priceFormat.format(event.priceMinor / 100)}</strong>
      <p>{availability}</p>
      {children}
    </div>
  </li>;
}
