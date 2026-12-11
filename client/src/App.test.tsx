// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

function openDashboard() {
  render(<MemoryRouter initialEntries={["/dashboard"]}><App /></MemoryRouter>);
}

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
