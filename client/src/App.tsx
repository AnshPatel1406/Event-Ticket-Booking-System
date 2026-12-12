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

  const dashboard = <Navigate to="/dashboard" replace />;
  return <>
    <header className="site-header flex flex-wrap items-center justify-between gap-4">
      <span className="brand flex items-center gap-3"><i className="brand-icon" aria-hidden="true" />Box Office</span>
      {token && <nav aria-label="Account" className="flex flex-wrap items-center gap-4">
        <NavLink className="quiet" to="/dashboard">Upcoming events</NavLink>
        <NavLink className="quiet" to="/my-bookings">My Bookings</NavLink>
        <button className="quiet" onClick={() => signOut(false)}>Sign out</button>
      </nav>}
    </header>
    <Routes>
      <Route path="/register" element={token ? dashboard : <AuthScreen key="register" register onLogin={signIn} />} />
      <Route path="/login" element={token ? dashboard : <AuthScreen key="login" onLogin={signIn} />} />
      <Route path="/dashboard" element={token ? <Dashboard token={token} signOut={signOut} /> : <Navigate to="/login" replace />} />
      <Route path="/my-bookings" element={token ? <MyBookings token={token} signOut={signOut} /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />
    </Routes>
  </>;
}
