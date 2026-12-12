// Shows the signed-in buyer's receipts and eligible cancellation controls.
// App mounts this screen for the My Bookings route.
import { useToast } from "./Toast";
import { useMemo, useState } from "react";
import { useBeforeStart } from "./useBeforeStart";
import { useAuthenticatedList } from "./useAuthenticatedList";

type Receipt = {
  id: string;
  eventName: string;
  startsAt: string;
  tickets: number;
  totalMinor: string;
  status: "confirmed" | "cancelled" | "rejected";
  confirmationRemainingMs?: number;
};

// Keep totals as large integers until display so even the last paise remains exact.
function purchaseTotal(minor: string) {
  const paise = BigInt(minor);
  const rupees = (paise / 100n).toLocaleString("en-IN");
  return `₹${rupees}.${String(paise % 100n).padStart(2, "0")}`;
}

// Show cancellation for a confirmed future receipt; POST its ID to the cancellation route.
function ReceiptStatus({ receipt, token, signOut, refresh }: {
  receipt: Receipt; token: string; signOut: () => void; refresh: () => void;
}) {
  // A successful cancellation can arrive before the screen loads a fresh copy of the receipt.
  const [cancelled, setCancelled] = useState(false);
  const [pending, setPending] = useState(false);
  const notify = useToast();
  const start = Date.parse(receipt.startsAt);
  const confirmed = receipt.status === "confirmed" && !cancelled;
  const beforeStart = useBeforeStart(start, confirmed);
  // Anchor the database's remaining duration once per response, including after a reload.
  const confirmationAt = useMemo(() => Date.now() + (receipt.confirmationRemainingMs ?? 0), [receipt]);
  const awaiting = useBeforeStart(confirmationAt, confirmed && !!receipt.confirmationRemainingMs);
  const status = confirmed ? (awaiting ? "pending" : "confirmed") : cancelled ? "cancelled" : receipt.status;
  const labels = { pending: "Pending confirmation", confirmed: "Confirmed", rejected: "Seats unavailable", cancelled: "Cancelled" };

  async function cancel() {
    if (pending || !confirmed) return;
    // Recheck the deadline during the click in case the browser delayed its timer.
    if (Date.now() >= start) return;
    setPending(true);
    try {
      const response = await fetch(`/api/bookings/${receipt.id}/cancel`, {
        method: "POST", headers: { Authorization: "Bearer " + token },
      });
      if (response.status === 401) return signOut();
      if (response.ok) {
        setCancelled(true);
        notify(`Booking cancelled for ${receipt.eventName}.`);
      } else {
        const problem = await response.json();
        notify(problem.error || "Could not cancel this booking.", "error");
        refresh();
      }
    } catch {
      notify("Could not confirm cancellation. Check the booking status before trying again.", "error");
      refresh();
    } finally {
      setPending(false);
    }
  }

  return <div className="receipt-actions">
    <p className="receipt-status" data-status={status} aria-live="polite">{labels[status]}</p>
    {beforeStart && <button className="quiet" disabled={pending} onClick={cancel}>
      {pending ? "Cancelling…" : "Cancel"}
    </button>}
  </div>;
}

// Load GET /api/bookings/me; the server chooses the buyer from the verified token.
export function MyBookings({ token, signOut }: { token: string; signOut: () => void }) {
  const { items: receipts, error, refresh } = useAuthenticatedList<Receipt>("/api/bookings/me", token, signOut);

  return <main className="dashboard">
    <h1>My Bookings</h1>
    {error ? <div className="notice" role="alert">Could not load bookings. <button className="quiet" onClick={refresh}>Try again</button></div>
      : receipts === null ? <p className="notice" role="status">Loading bookings…</p>
      : receipts.length === 0 ? <p className="notice">You have no bookings yet.</p>
      : <ul className="grid gap-4">{receipts.map(receipt => {
          const date = new Date(receipt.startsAt);
          return <li key={receipt.id} className="receipt">
            <time className="receipt-stub" dateTime={receipt.startsAt}>
              <span>{date.toLocaleDateString(undefined, { month: "short" })}</span>
              <strong>{date.getDate()}</strong>
              <span>{date.getFullYear()}</span>
            </time>
            <div className="receipt-body">
              <div className="receipt-show">
                <h2>{receipt.eventName}</h2>
                <p>{receipt.tickets} {receipt.tickets === 1 ? "ticket" : "tickets"}</p>
              </div>
              <div><p className="category">{receipt.status === "rejected" ? "Amount charged" : "Purchase total"}</p><strong>{purchaseTotal(receipt.totalMinor)}</strong></div>
              <ReceiptStatus receipt={receipt} token={token} signOut={signOut} refresh={refresh} />
            </div>
          </li>;
        })}</ul>}
  </main>;
}
