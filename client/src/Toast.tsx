// Mount once above the routes so feedback survives redirects and inventory refreshes.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Tone = "success" | "error";
type Notify = (message: string, tone?: Tone) => void;
const ToastContext = createContext<Notify | null>(null);

export function useToast() {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error("ToastProvider is required.");
  return notify;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ message: string; tone: Tone } | null>(null);
  const [paused, setPaused] = useState(false);
  const notify = useCallback<Notify>((message, tone = "success") => {
    setNotice({ message, tone });
  }, []);

  // Errors stay until dismissed or replaced. Give readers time when they hover or focus.
  useEffect(() => {
    if (!notice || notice.tone === "error" || paused) return;
    const timer = window.setTimeout(() => setNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [notice, paused]);

  function dismiss() {
    setNotice(null);
    setPaused(false);
  }

  const isError = notice?.tone === "error";
  return <ToastContext.Provider value={notify}>
    {children}
    {notice && <div className="toast" data-tone={notice.tone}
      onMouseEnter={() => setPaused(true)} onMouseLeave={e => setPaused(e.currentTarget.matches(":focus-within"))}
      onFocus={() => setPaused(true)} onBlur={e => setPaused(e.currentTarget.matches(":hover"))}>
      <span className="toast-icon" aria-hidden="true">{isError ? "!" : "✓"}</span>
      <p role={isError ? "alert" : "status"}>{notice.message}</p>
      <button type="button" aria-label="Dismiss notification"
        onClick={dismiss}>×</button>
    </div>}
  </ToastContext.Provider>;
}
