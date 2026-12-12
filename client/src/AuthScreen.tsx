// Displays the registration and login forms linked from App.
// Sends credentials to the public /api/auth routes.
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

// Use the route to choose the form; after registration, carry the email back to sign-in.
export function AuthScreen({ register = false, onLogin }: { register?: boolean; onLogin: (token: string) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState<string>(location.state?.email ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = register ? "Create account" : "Sign in";

  // A new account still needs a successful login before App receives a token.
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/" + (register ? "register" : "login"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Your request could not be completed.");
      } else if (register) {
        navigate("/login", { replace: true, state: { email, registered: true } });
      } else if (typeof result.token === "string" && result.token.length > 0) {
        onLogin(result.token);
      } else {
        setError("Sign-in failed. Please try again.");
      }
    } catch {
      setError("Could not reach the booking service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-layout">
    <div className="poster" aria-hidden="true"><div className="ticket ticket-back" /><div className="ticket ticket-front"><i className="record" /><i className="stub" /></div></div>
    <section className="form-panel">
      <h1>{title}</h1>
      <p className="intro">{register ? "Create your account to explore upcoming events." : "Sign in to see upcoming events."}</p>
      <form onSubmit={submit} className="grid gap-5">
        {location.state?.registered && <p role="status">Account created. Sign in to continue.</p>}
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete={register ? "new-password" : "current-password"} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">{busy ? "Please wait…" : title}</button>
      </form>
      <p className="switch">{register ? "Already registered?" : "New to Box Office?"} <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create account"}</Link></p>
    </section>
  </main>;
}
