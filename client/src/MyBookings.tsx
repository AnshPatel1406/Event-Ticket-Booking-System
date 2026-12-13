// Shows the signed-in buyer's receipts and eligible cancellation controls.
// App mounts this screen for the My Bookings route.
import { useMemo, useState } from "react";
import { useToast } from "./Toast";
import { useBeforeStart } from "./useBeforeStart";
import { useAuthenticatedList } from "./useAuthenticatedList";

type Status = "pending" | "confirmed" | "rejected" | "cancelled";
type Receipt = {
  id: string;
  eventName: string;
  startsAt: string;
  tickets: number;
  totalMinor: string;
  status: "confirmed" | "cancelled" | "rejected";
  confirmationRemainingMs?: number;
};

const LABELS: Record<Status, string> = {
  pending: "Pending confirmation",
  confirmed: "Confirmed",
  rejected: "Seats unavailable",
  cancelled: "Cancelled",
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

  // What the buyer sees: cancelled here, still waiting for confirmation, or the stored status.
  let status: Status = receipt.status;
  if (cancelled) status = "cancelled";
  else if (confirmed && awaiting) status = "pending";

  async function cancel() {
    // Recheck the deadline during the click in case the browser delayed its timer.
    if (pending || !confirmed || Date.now() >= start) return;
    setPending(true);
    try {
      const response = await fetch(`/api/bookings/${receipt.id}/cancel`, {
        method: "POST", headers: { Authorization: "Bearer " + token },
      });
      if (response.status === 401) return signOut();
      if (!response.ok) {
        const problem = await response.json();
        notify(problem.error || "Could not cancel this booking.", "error");
        refresh();
        return;
      }
      setCancelled(true);
      notify(`Booking cancelled for ${receipt.eventName}.`);
    } catch {
      notify("Could not confirm cancellation. Check the booking status before trying again.", "error");
      refresh();
    } finally {
      setPending(false);
    }
  }

  return <div className="receipt-actions">
    <p className="receipt-status" data-status={status} aria-live="polite">{LABELS[status]}</p>
    {beforeStart && <button className="quiet" disabled={pending} onClick={cancel}>
      {pending ? "Cancelling…" : "Cancel"}
    </button>}
  </div>;
}

// One receipt row: date stub, event name, ticket count, total and status.
function ReceiptCard({ receipt, token, signOut, refresh }: {
  receipt: Receipt; token: string; signOut: () => void; refresh: () => void;
}) {
  const date = new Date(receipt.startsAt);
  return <li className="receipt">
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
      <div>
        <p className="category">{receipt.status === "rejected" ? "Amount charged" : "Purchase total"}</p>
        <strong>{purchaseTotal(receipt.totalMinor)}</strong>
      </div>
      <ReceiptStatus receipt={receipt} token={token} signOut={signOut} refresh={refresh} />
    </div>
  </li>;
}

// Load GET /api/bookings/me; the server chooses the buyer from the verified token.
export function MyBookings({ token, signOut }: { token: string; signOut: () => void }) {
  const { items: receipts, error, refresh } = useAuthenticatedList<Receipt>("/api/bookings/me", token, signOut);

  let body;
  if (error) {
    body = <div className="notice" role="alert">Could not load bookings. <button className="quiet" onClick={refresh}>Try again</button></div>;
  } else if (receipts === null) {
    body = <p className="notice" role="status">Loading bookings…</p>;
  } else if (receipts.length === 0) {
    body = <p className="notice">You have no bookings yet.</p>;
  } else {
    body = <ul className="grid gap-4">
      {receipts.map(r => <ReceiptCard key={r.id} receipt={r} token={token} signOut={signOut} refresh={refresh} />)}
    </ul>;
  }

  return <main className="dashboard"><h1>My Bookings</h1>{body}</main>;
}