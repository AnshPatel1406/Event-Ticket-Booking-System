// Displays the registration and login forms linked from App.
// Sends credentials to the public /api/auth routes.
import { useToast } from "./Toast";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

// Use the route to choose the form; after registration, carry the email back to sign-in.
export function AuthScreen({ register = false, onLogin }: { register?: boolean; onLogin: (token: string) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState<string>(location.state?.email ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const notify = useToast();
  const title = register ? "Create account" : "Sign in";

  // A new account still needs a successful login before App receives a token.
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/" + (register ? "register" : "login"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        notify(result.error ?? "Your request could not be completed.", "error");
        return;
      }
      if (register) {
        notify("Account created. Sign in to continue.");
        navigate("/login", { replace: true, state: { email } });
        return;
      }
      if (typeof result.token !== "string" || !result.token.length) {
        notify("Sign-in failed. Please try again.", "error");
        return;
      }
      onLogin(result.token);
    } catch {
      notify("Could not reach the booking service. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-layout">
    <div className="poster" aria-hidden="true">
      <div className="ticket ticket-back" />
      <div className="ticket ticket-front"><i className="record" /><i className="stub" /></div>
    </div>
    <section className="form-panel">
      <h1>{title}</h1>
      <p className="intro">{register ? "Create your account to explore upcoming events." : "Sign in to see upcoming events."}</p>
      <form onSubmit={submit} className="grid gap-5">
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete={register ? "new-password" : "current-password"} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button disabled={busy} className="primary">{busy ? "Please wait…" : title}</button>
      </form>
      <p className="switch">{register ? "Already registered?" : "New to Box Office?"} <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create account"}</Link></p>
    </section>
  </main>;
}
