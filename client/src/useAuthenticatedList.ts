import { useEffect, useState } from "react";

export function useAuthenticatedList<T>(path: string, token: string, signOut: () => void) {
  const [items, setItems] = useState<T[] | null>(null);
  const [headers, setHeaders] = useState<Headers | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError(false);
      try {
        const response = await fetch(path, {
          headers: { Authorization: "Bearer " + token }, signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) return signOut();
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) {
          setItems(data);
          setHeaders(response.headers);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [path, token, signOut, attempt]);

  return { items, headers, error, refresh: () => setAttempt(value => value + 1) };
}
