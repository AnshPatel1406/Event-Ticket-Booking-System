// Coordinates sign-in state and navigation between the dashboard and receipts.
// Rendered by main.tsx inside the browser router.
import { ToastProvider, useToast } from "./Toast";
import { useCallback, useState } from "react";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import { AuthScreen } from "./AuthScreen";
import { Dashboard } from "./Dashboard";
import { MyBookings } from "./MyBookings";

// Choose the initial screen from this tab's saved login token.
export function App() {
  return <ToastProvider><AppRoutes /></ToastProvider>;
}

function AppRoutes() {
  const notify = useToast();
  const [token, setToken] = useState(() => sessionStorage.getItem("accessToken"));
  // Keep the callback stable so protected screens can use it in their data-loading effects.
  const signOut = useCallback((expired = true) => {
    sessionStorage.removeItem("accessToken");
    setToken(null);
    if (expired) notify("Your session expired. Sign in again.", "error");
    else notify("Signed out.");
  }, [notify]);

  function signIn(value: string) {
    sessionStorage.setItem("accessToken", value);
    setToken(value);
    notify("Signed in.");
  }

  // Each session gets its own routes; unknown URLs go to the appropriate landing page.
  let pages;
  if (token) {
    pages = <Routes>
      <Route path="/dashboard" element={<Dashboard token={token} signOut={signOut} />} />
      <Route path="/my-bookings" element={<MyBookings token={token} signOut={signOut} />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>;
  } else {
    pages = <Routes>
      <Route path="/register" element={<AuthScreen key="register" register onLogin={signIn} />} />
      <Route path="/login" element={<AuthScreen key="login" onLogin={signIn} />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>;
  }

  return <>
    <header className="site-header flex flex-wrap items-center justify-between gap-4">
      <span className="brand flex items-center gap-3"><i className="brand-icon" aria-hidden="true" />Box Office</span>
      {token && <nav aria-label="Account" className="account-nav">
        <NavLink to="/dashboard">Upcoming events</NavLink>
        <NavLink to="/my-bookings">My Bookings</NavLink>
        <button onClick={() => signOut(false)}>Sign out</button>
      </nav>}
    </header>
    {pages}
  </>;
}
