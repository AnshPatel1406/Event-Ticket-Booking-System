import { useCallback, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthScreen } from "./AuthScreen";
import { Dashboard } from "./Dashboard";

export function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem("accessToken"));
  const signOut = useCallback(() => {
    sessionStorage.removeItem("accessToken");
    setToken(null);
  }, []);

  function signIn(value: string) {
    sessionStorage.setItem("accessToken", value);
    setToken(value);
  }

  const dashboard = <Navigate to="/dashboard" replace />;
  return <>
    <header className="site-header flex items-center justify-between">
      <span className="brand flex items-center gap-3"><i className="brand-icon" aria-hidden="true" />Box Office</span>
      {token && <button className="quiet" onClick={signOut}>Sign out</button>}
    </header>
    <Routes>
      <Route path="/register" element={token ? dashboard : <AuthScreen key="register" register onLogin={signIn} />} />
      <Route path="/login" element={token ? dashboard : <AuthScreen key="login" onLogin={signIn} />} />
      <Route path="/dashboard" element={token ? <Dashboard token={token} signOut={signOut} /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />
    </Routes>
  </>;
}
