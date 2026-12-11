// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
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

it("opens the signed-in buyer's receipts from the dashboard", async () => {
  sessionStorage.setItem("accessToken", "buyer-token");
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json([
      { id: "a", eventName: "Jazz Night", tickets: 2, totalMinor: "25050", status: "confirmed" },
      { id: "b", eventName: "Folk Night", tickets: 1, totalMinor: "9007199254740993", status: "cancelled" },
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
  expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(credentials.email);
  await user.type(screen.getByLabelText("Password"), credentials.password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText(event.name)).toBeTruthy();
  for (const [index, endpoint] of ["register", "login"].entries()) {
    expect(fetchApi.mock.calls[index][0]).toBe("/api/auth/" + endpoint);
    expect(JSON.parse(fetchApi.mock.calls[index][1].body)).toEqual(credentials);
  }
  expect(fetchApi.mock.calls[2][0]).toBe("/api/events");
  expect(new Headers(fetchApi.mock.calls[2][1].headers).get("Authorization")).toBe("Bearer login-token");
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
});

it("clears an expired session when the API returns 401", async () => {
  sessionStorage.setItem("accessToken", "expired");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
  openDashboard();
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(sessionStorage.getItem("accessToken")).toBeNull();
});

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
  expect(card.getByRole("status").textContent).toMatch(/booked/i);
  expect(screen.getByText("8 seats available")).toBeTruthy();
  const [url, options] = fetchApi.mock.calls[1];
  expect(url).toBe("/api/events/folk/book");
  expect(options.method).toBe("POST");
  expect(new Headers(options.headers).get("Authorization")).toBe("Bearer fan-token");
  expect(JSON.parse(options.body)).toEqual({ tickets: 3 });
});
