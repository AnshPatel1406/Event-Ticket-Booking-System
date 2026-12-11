import { useEffect, useState } from "react";
import { useAuthenticatedList } from "./useAuthenticatedList";

type Receipt = {
  id: string;
  eventName: string;
  startsAt: string;
  tickets: number;
  totalMinor: string;
  status: "confirmed" | "cancelled";
};

function purchaseTotal(minor: string) {
  const paise = BigInt(minor);
  const rupees = (paise / 100n).toLocaleString("en-IN");
  return `₹${rupees}.${String(paise % 100n).padStart(2, "0")}`;
}

function ReceiptStatus({ receipt, token, signOut, refresh }: {
  receipt: Receipt; token: string; signOut: () => void; refresh: () => void;
}) {
  const [cancelled, setCancelled] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  const start = Date.parse(receipt.startsAt);
  const confirmed = receipt.status === "confirmed" && !cancelled;
  useEffect(() => {
    if (!confirmed || !(start > now)) return;
    const checkTime = () => setNow(Date.now());
    // Browsers accept timeout delays up to a signed 32-bit integer.
    const timer = window.setTimeout(checkTime, Math.min(start - Date.now(), 2_147_483_647));
    window.addEventListener("focus", checkTime);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", checkTime);
    };
  }, [confirmed, start, now]);

  async function cancel() {
    if (pending || !confirmed) return;
    if (Date.now() >= start) {
      setNow(Date.now());
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/bookings/${receipt.id}/cancel`, {
        method: "POST", headers: { Authorization: "Bearer " + token },
      });
      if (response.status === 401) return signOut();
      if (response.ok) {
        setCancelled(true);
      } else {
        const problem = await response.json();
        setError(problem.error || "Could not cancel this booking.");
        refresh();
      }
    } catch {
      setError("Could not confirm cancellation. Check the booking status before trying again.");
      refresh();
    } finally {
      setPending(false);
    }
  }

  return <div>
    <p aria-live="polite">{confirmed ? "Confirmed" : "Cancelled"}</p>
    {confirmed && start > now && <button className="quiet" disabled={pending} onClick={cancel}>
      {pending ? "Cancelling…" : "Cancel"}
    </button>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

export function MyBookings({ token, signOut }: { token: string; signOut: () => void }) {
  const { items: receipts, error, refresh } = useAuthenticatedList<Receipt>("/api/bookings/me", token, signOut);

  return <main className="dashboard">
    <h1>My Bookings</h1>
    {error ? <div className="notice" role="alert">Could not load bookings. <button className="quiet" onClick={refresh}>Try again</button></div>
      : receipts === null ? <p className="notice" role="status">Loading bookings…</p>
      : receipts.length === 0 ? <p className="notice">You have no bookings yet.</p>
      : <ul className="grid gap-4">{receipts.map(receipt => <li key={receipt.id}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-(--line) bg-(--paper) p-5">
          <div><h2 className="text-2xl">{receipt.eventName}</h2>
            <p>{receipt.tickets} {receipt.tickets === 1 ? "ticket" : "tickets"}</p></div>
          <div><p className="category">Purchase total</p><strong>{purchaseTotal(receipt.totalMinor)}</strong></div>
          <ReceiptStatus receipt={receipt} token={token} signOut={signOut} refresh={refresh} />
        </li>)}</ul>}
  </main>;
}
