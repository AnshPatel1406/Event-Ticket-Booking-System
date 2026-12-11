import { useAuthenticatedList } from "./useAuthenticatedList";

type Receipt = {
  id: string;
  eventName: string;
  tickets: number;
  totalMinor: string;
  status: "confirmed" | "cancelled";
};

function purchaseTotal(minor: string) {
  const paise = BigInt(minor);
  const rupees = (paise / 100n).toLocaleString("en-IN");
  return `₹${rupees}.${String(paise % 100n).padStart(2, "0")}`;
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
          <p>{receipt.status === "confirmed" ? "Confirmed" : "Cancelled"}</p>
        </li>)}</ul>}
  </main>;
}
