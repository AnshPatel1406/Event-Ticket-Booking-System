// Keeps time-sensitive actions in step with the event start instant.
// Used by the ticket form and by receipt cancellation on My Bookings.
import { useEffect, useState } from "react";

// Schedule the next eligibility change without polling the API.
export function useBeforeStart(start: number, enabled: boolean) {
  const [now, setNow] = useState(Date.now);
  const beforeStart = enabled && start > now;

  useEffect(() => {
    if (!beforeStart) return;
    const checkTime = () => setNow(Date.now());
    // Distant events need more than one timeout because browsers cap each delay.
    const remainingMs = start - Date.now();
    const timer = window.setTimeout(checkTime, Math.min(remainingMs, 2_147_483_647));
    window.addEventListener("focus", checkTime);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", checkTime);
    };
  }, [beforeStart, start, now]);

  return beforeStart;
}
