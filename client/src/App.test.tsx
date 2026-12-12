// @vitest-environment jsdom
// Exercises the account and ticket screens through links, forms and buttons.
// Vitest renders App with an in-memory router and supplies controlled API responses.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

function openDashboard() {
  render(<MemoryRouter initialEntries={["/dashboard"]}><App /></MemoryRouter>);
}

const studioEvent = { id: "studio", code: "STUDIO", name: "Studio concert", category: "Music",
  venue: "City Hall", startsAt: new Date(2031, 5, 8, 19).toISOString(), priceMinor: 12550, seatsAvailable: 12 };

// Simulate the start instant while the screen remains open, without waiting in real time.
it("closes booking at the start instant on an open dashboard", async () => {
  vi.useFakeTimers();
  sessionStorage.setItem("accessToken", "buyer");
  const api = vi.fn().mockResolvedValue(Response.json([{ ...studioEvent, startsAt: new Date(Date.now() + 1000) }]));
  vi.stubGlobal("fetch", api);
  await act(async () => openDashboard());
  expect(screen.getByRole("button", { name: "Book tickets" })).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(screen.queryByRole("button", { name: "Book tickets" })).toBeNull();
  expect(screen.getByText("Booking closed. This event has started.")).toBeTruthy();
  expect(api).toHaveBeenCalledTimes(1);
});

// A conflict must replace stale availability and cannot announce a successful purchase.
it("shows the conflict and sold-out state when another buyer takes the last seat", async () => {
  sessionStorage.setItem("accessToken", "buyer");
  const api = vi.fn().mockResolvedValueOnce(Response.json([{ ...studioEvent, seatsAvailable: 1 }]))
    .mockResolvedValueOnce(Response.json({ error: "Not enough seats available." }, { status: 409 }))
    .mockResolvedValueOnce(Response.json([{ ...studioEvent, seatsAvailable: 0 }]));
  vi.stubGlobal("fetch", api);
  openDashboard();
  await screen.findByText("1 seat available");
  await userEvent.setup().click(screen.getByRole("button", { name: "Book tickets" }));
  await screen.findByText("Sold out");
  expect(screen.getByRole("alert").textContent).toBe("Not enough seats available.");
  expect(screen.queryByRole("button", { name: "Book tickets" })).toBeNull();
  expect(screen.queryByText(/Booked 1 ticket/)).toBeNull();
});

// The search request must preserve local day boundaries and exact paise values.
it("applies combined dashboard search filters and clears them", async () => {
  sessionStorage.setItem("accessToken", "buyer");
  const api = vi.fn().mockResolvedValueOnce(Response.json([studioEvent]))
    .mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json([studioEvent]));
  vi.stubGlobal("fetch", api);
  const user = userEvent.setup();
  openDashboard();
  await screen.findByText(studioEvent.name);
  for (const [label, value] of Object.entries({
    "Event name": "Jazz",
    "From date": "2031-06-08", "Through date": "2031-06-08", "Minimum price (₹)": "0", "Maximum price (₹)": "12.34",
  })) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  await user.selectOptions(screen.getByRole("combobox", { name: "Filter by category" }), "Music");
  await screen.findByText("No shows match these filters.");
  expect(screen.getByRole("option", { name: "City Hall" })).toBeTruthy();
  const url = new URL(api.mock.calls[1][0], "http://localhost");
  expect(url.pathname).toBe("/api/events/search");
  expect(Object.fromEntries(url.searchParams)).toEqual({ name: "Jazz", category: "Music",
    from: new Date(2031, 5, 8).toISOString(), until: new Date(2031, 5, 9).toISOString(),
    minPriceMinor: "0", maxPriceMinor: "1234" });
  await user.click(screen.getByRole("button", { name: "Show all events" }));
  await screen.findByText(studioEvent.name);
  expect(api.mock.calls[2][0]).toBe("/api/events");
});

// An admin edit must prefill saved details and leave the live seat count alone.
it("lets an admin create and edit an event on the dashboard", async () => {
  sessionStorage.setItem("accessToken", "admin-token");
  const adminList = (items: typeof studioEvent[]) => Response.json(items, { headers: { Allow: "GET, HEAD, POST" } });
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(adminList([]))
    .mockResolvedValueOnce(Response.json({ id: studioEvent.id }, { status: 201 }))
    .mockResolvedValueOnce(adminList([studioEvent]))
    .mockResolvedValueOnce(Response.json({ id: studioEvent.id }))
    .mockResolvedValueOnce(adminList([{ ...studioEvent, name: "Late concert" }]));
  vi.stubGlobal("fetch", fetchApi);
  const user = userEvent.setup();
  openDashboard();
  await user.click(await screen.findByRole("button", { name: "Create event" }));
  for (const [label, value] of Object.entries({
    Code: "STUDIO", Name: "Studio concert", Category: "Music", Venue: "City Hall",
    "Starts at": "2031-06-08T19:00", "Ticket price (₹)": "125.50", "Available seats": "12",
  })) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  await user.click(screen.getByRole("button", { name: "Save event" }));
  await screen.findByRole("heading", { name: studioEvent.name });
  const manage = screen.getByText("Manage event");
  expect(manage.closest("details")?.open).toBe(false);
  await user.click(manage);
  await user.click(screen.getByRole("button", { name: "Edit event" }));
  const name = screen.getByLabelText("Name") as HTMLInputElement;
  expect(name.value).toBe(studioEvent.name);
  expect(screen.queryByLabelText("Available seats")).toBeNull();
  await user.clear(name);
  await user.type(name, "Late concert");
  await user.click(screen.getByRole("button", { name: "Save event" }));
  await screen.findByRole("heading", { name: "Late concert" });
  const { id, seatsAvailable, ...details } = studioEvent;
  for (const [index, url, method, body] of [
    [1, "/api/events", "POST", { ...details, seatsAvailable }],
    [3, "/api/events/" + id, "PUT", { ...details, name: "Late concert" }],
  ] as const) {
    const [path, options] = fetchApi.mock.calls[index];
    expect(path).toBe(url);
    expect(options.method).toBe(method);
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer admin-token");
    expect(JSON.parse(options.body)).toEqual(body);
  }
});

// A buyer's event list must expose only customer actions.
it("hides event management controls from a regular user", async () => {
  sessionStorage.setItem("accessToken", "buyer-token");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([studioEvent], { headers: { Allow: "GET, HEAD" } })));
  openDashboard();
  await screen.findByRole("heading", { name: studioEvent.name });
  expect(screen.queryByRole("button", { name: "Create event" })).toBeNull();
  expect(screen.queryByText("Manage event")).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit event" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete event" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Add seats" })).toBeNull();
});

// Restocking must bring back the booking form after the server reports available seats.
it("lets an admin add seats to a sold-out event and restores its booking control", async () => {
  sessionStorage.setItem("accessToken", "admin-token");
  const headers = { Allow: "GET, HEAD, POST" };
  const listing = (seatsAvailable: number) => Response.json([{ ...studioEvent, seatsAvailable }], { headers });
  const api = vi.fn().mockResolvedValueOnce(listing(0))
    .mockResolvedValueOnce(Response.json({ seatsAvailable: 3 })).mockResolvedValueOnce(listing(3));
  vi.stubGlobal("fetch", api);
  const user = userEvent.setup();
  openDashboard();
  await screen.findByText("Sold out");
  await user.click(screen.getByText("Manage event"));
  expect(screen.queryByRole("button", { name: "Book tickets" })).toBeNull();
  const input = screen.getByRole("spinbutton", { name: "Seats to add" });
  await user.type(input, "1.5");
  await user.click(screen.getByRole("button", { name: "Add seats" }));
  expect(api).toHaveBeenCalledTimes(1);
  await user.clear(input);
  await user.type(input, "3");
  await user.click(screen.getByRole("button", { name: "Add seats" }));
  await screen.findByText("3 seats available");
  expect(screen.getByRole("button", { name: "Book tickets" })).toBeTruthy();
  const [url, options] = api.mock.calls[1];
  expect(url).toBe("/api/events/studio/add-seats");
  expect(options.method).toBe("POST");
  expect(new Headers(options.headers).get("Authorization")).toBe("Bearer admin-token");
  expect(JSON.parse(options.body)).toEqual({ seats: 3 });
});

// Deletion must target only the confirmed card and wait for the refreshed list.
it("lets an admin delete the selected event after confirmation", async () => {
  sessionStorage.setItem("accessToken", "admin-token");
  const other = { ...studioEvent, id: "second", name: "Second show" };
  const headers = { Allow: "GET, HEAD, POST" };
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json([other, studioEvent], { headers }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json([other], { headers }));
  vi.stubGlobal("fetch", fetchApi);
  const user = userEvent.setup();
  openDashboard();
  const [, card] = await screen.findAllByRole("listitem");
  await user.click(within(card).getByText("Manage event"));
  await user.click(within(card).getByRole("button", { name: "Delete event" }));
  expect(fetchApi).toHaveBeenCalledTimes(1);
  await user.click(within(card).getByRole("button", { name: "Confirm delete" }));
  await vi.waitFor(() => expect(screen.queryByRole("heading", { name: studioEvent.name })).toBeNull());
  expect(screen.getByRole("heading", { name: other.name })).toBeTruthy();
  const [url, options] = fetchApi.mock.calls[1];
  expect(url).toBe("/api/events/studio");
  expect(options.method).toBe("DELETE");
  expect(new Headers(options.headers).get("Authorization")).toBe("Bearer admin-token");
});

// Returning from a valid cancellation must show inventory freshly read from the API.
it("cancels only an upcoming confirmed receipt and shows the restored seats on return", async () => {
  sessionStorage.setItem("accessToken", "buyer-token");
  const startsAt = new Date(Date.now() + 86_400_000).toISOString();
  const event = { id: "jazz", name: "Jazz Night", startsAt, venue: "Town Hall", category: "Concert",
    priceMinor: 12525, seatsAvailable: 3, code: "JAZZ" };
  const receipt = { id: "owned", eventName: event.name, tickets: 2, totalMinor: "25050", status: "confirmed", startsAt };
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json([event]))
    .mockResolvedValueOnce(Response.json([receipt, { ...receipt, id: "past", startsAt: new Date(0).toISOString() },
      { ...receipt, id: "previous", status: "cancelled" }]))
    .mockResolvedValueOnce(Response.json({ id: receipt.id, status: "cancelled" }))
    .mockResolvedValueOnce(Response.json([{ ...event, seatsAvailable: 5 }]));
  vi.stubGlobal("fetch", fetchApi);
  const user = userEvent.setup();
  openDashboard();
  await screen.findByText("3 seats available");
  await user.click(screen.getByRole("link", { name: "My Bookings" }));
  const [eligible] = await screen.findAllByRole("listitem");
  expect(within(eligible).getByRole("time").getAttribute("datetime")).toBe(startsAt);
  expect(screen.getByRole("link", { name: "My Bookings", current: "page" })).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
  await user.click(within(eligible).getByRole("button", { name: "Cancel" }));
  expect(await within(eligible).findByText("Cancelled")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  const [url, options] = fetchApi.mock.calls[2];
  expect(url).toBe("/api/bookings/owned/cancel");
  expect(options.method).toBe("POST");
  expect(new Headers(options.headers).get("Authorization")).toBe("Bearer buyer-token");
  await user.click(screen.getByRole("link", { name: "Upcoming events" }));
  expect(await screen.findByText("5 seats available")).toBeTruthy();
  expect(fetchApi.mock.calls[3][0]).toBe("/api/events");
});

// An open receipt reveals its final confirmation at the end of the server's waiting period.
it("shows the remaining confirmation window and keeps unsuccessful requests distinct", async () => {
  vi.useFakeTimers();
  sessionStorage.setItem("accessToken", "buyer");
  const receipt = { id: "won", eventName: "Matinee", tickets: 1, totalMinor: "100",
    startsAt: new Date(Date.now() + 60_000).toISOString(), status: "confirmed", confirmationRemainingMs: 30_000 };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([
    receipt, { ...receipt, id: "lost", status: "rejected", totalMinor: "0", confirmationRemainingMs: 0 },
  ])));
  await act(async () => {
    render(<MemoryRouter initialEntries={["/my-bookings"]}><App /></MemoryRouter>);
  });
  await act(() => vi.advanceTimersByTimeAsync(29_999));
  expect(screen.getByText("Pending confirmation")).toBeTruthy();
  expect(screen.getByText("Seats unavailable")).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByText("Confirmed")).toBeTruthy();
  expect(screen.queryByText("Pending confirmation")).toBeNull();
});

// An open receipt must lose its cancellation action at the start instant.
it("removes Cancel at the start instant while the receipt stays open", async () => {
  vi.useFakeTimers();
  sessionStorage.setItem("accessToken", "buyer-token");
  const startsAt = new Date(Date.now() + 1000).toISOString();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json([
    { id: "soon", eventName: "Matinee", tickets: 1, totalMinor: "100", status: "confirmed", startsAt },
  ])));
  await act(async () => {
    render(<MemoryRouter initialEntries={["/my-bookings"]}><App /></MemoryRouter>);
  });
  expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(screen.getByText("Confirmed")).toBeTruthy();
});

// History must show the signed-in buyer's stored totals, including large exact values.
it("opens the signed-in buyer's receipts from the dashboard", async () => {
  sessionStorage.setItem("accessToken", "buyer-token");
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json([
      { id: "a", eventName: "Jazz Night", tickets: 2, totalMinor: "25050", status: "confirmed", startsAt: studioEvent.startsAt },
      { id: "b", eventName: "Folk Night", tickets: 1, totalMinor: "9007199254740993", status: "cancelled", startsAt: studioEvent.startsAt },
    ]));
  vi.stubGlobal("fetch", fetchApi);
  openDashboard();
  await userEvent.setup().click(screen.getByRole("link", { name: "My Bookings" }));
  expect(await screen.findByRole("heading", { name: "My Bookings" })).toBeTruthy();
  const [jazz, folk] = await screen.findAllByRole("listitem");
  for (const [card, fields] of [
    [jazz, ["Jazz Night", "2 tickets", "₹250.50", "Confirmed"]],
    [folk, ["Folk Night", "1 ticket", "₹9,00,71,99,25,47,409.93", "Cancelled"]],
  ] as const) {
    for (const field of fields) expect(within(card).getByText(field)).toBeTruthy();
  }
  const [url, options] = fetchApi.mock.calls[1];
  expect(url).toBe("/api/bookings/me");
  expect(new Headers(options.headers).get("Authorization")).toBe("Bearer buyer-token");
});

// A protected deep link should lead through registration and login to event discovery.
it("registers and signs in from a protected dashboard, lists events, and signs out", async () => {
  const event = { id: "1", code: "JAZZ", name: "Midnight Jazz", venue: "Town Hall",
    category: "Concert", startsAt: "2031-06-11T18:30:00Z", priceMinor: 12500, seatsAvailable: 8 };
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ id: "user" }, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ token: "login-token" }))
    .mockResolvedValueOnce(Response.json([event]));
  vi.stubGlobal("fetch", fetchApi);
  const user = userEvent.setup();
  openDashboard();
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(fetchApi).not.toHaveBeenCalled();
  await user.click(screen.getByRole("link", { name: "Create account" }));
  const credentials = { email: "fan@example.test", password: "jazz-12345" };
  await user.type(screen.getByLabelText("Email"), credentials.email);
  await user.type(screen.getByLabelText("Password"), credentials.password);
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByText("Account created. Sign in to continue.");
  await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
  expect(screen.queryByText("Account created. Sign in to continue.")).toBeNull();
  expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(credentials.email);
  await user.type(screen.getByLabelText("Password"), credentials.password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText(event.name)).toBeTruthy();
  expect(screen.getByText("Signed in.")).toBeTruthy();
  for (const [index, endpoint] of ["register", "login"].entries()) {
    expect(fetchApi.mock.calls[index][0]).toBe("/api/auth/" + endpoint);
    expect(JSON.parse(fetchApi.mock.calls[index][1].body)).toEqual(credentials);
  }
  expect(fetchApi.mock.calls[2][0]).toBe("/api/events");
  expect(new Headers(fetchApi.mock.calls[2][1].headers).get("Authorization")).toBe("Bearer login-token");
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(screen.getByText("Signed out.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
});

// An expired session must send the viewer back to sign-in.
it("clears an expired session when the API returns 401", async () => {
  sessionStorage.setItem("accessToken", "expired");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
  openDashboard();
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(sessionStorage.getItem("accessToken")).toBeNull();
});

// A successful purchase must display server inventory, including changes by other buyers.
it("books the selected quantity for the chosen event and reloads its available seats", async () => {
  sessionStorage.setItem("accessToken", "fan-token");
  const jazz = { id: "jazz", code: "JAZZ", name: "Jazz Night", venue: "Hall", category: "Concert",
    startsAt: "2031-06-11T18:30:00Z", priceMinor: 12500, seatsAvailable: 8 };
  const folk = { ...jazz, id: "folk", code: "FOLK", name: "Folk Night", seatsAvailable: 6 };
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json([jazz, folk]))
    .mockResolvedValueOnce(Response.json({ id: "receipt" }, { status: 201 }))
    .mockResolvedValueOnce(Response.json([jazz, { ...folk, seatsAvailable: 2 }]));
  vi.stubGlobal("fetch", fetchApi);
  const user = userEvent.setup();
  openDashboard();
  await screen.findByText(folk.name);
  const card = within(screen.getAllByRole("listitem")[1]);
  const quantity = card.getByRole("spinbutton", { name: "Tickets" });
  await user.clear(quantity);
  await user.type(quantity, "3");
  await user.click(card.getByRole("button", { name: "Book tickets" }));

  expect(await card.findByText("2 seats available")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("Reserved 3 tickets for Folk Night. See My Bookings for confirmation.");
  expect(screen.getByText("8 seats available")).toBeTruthy();
  const [url, options] = fetchApi.mock.calls[1];
  expect(url).toBe("/api/events/folk/book");
  expect(options.method).toBe("POST");
  expect(new Headers(options.headers).get("Authorization")).toBe("Bearer fan-token");
  expect(JSON.parse(options.body)).toEqual({ tickets: 3 });
});
