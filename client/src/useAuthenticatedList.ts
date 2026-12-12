// Handles loading, expiry and refresh for protected API lists.
// Shared by Dashboard and MyBookings.
import { useEffect, useState } from "react";

// Track the request URL and token together so each screen loads the right account data.
export function useAuthenticatedList<T>(path: string, token: string, signOut: () => void, onLoaded?: (items: T[]) => void) {
  // Null means the first response is pending; an empty array means the request found no matches.
  const [items, setItems] = useState<T[] | null>(null);
  // Keep response headers because the dashboard uses Allow to decide which controls to show.
  const [headers, setHeaders] = useState<Headers | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadedPath, setLoadedPath] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError(false);
      try {
        const response = await fetch(path, {
          headers: { Authorization: "Bearer " + token }, signal: controller.signal,
        });
        // Ignore a response from a screen or filter that has already been replaced.
        if (controller.signal.aborted) return;
        if (response.status === 401) return signOut();
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) {
          setItems(data);
          setLoadedPath(path);
          onLoaded?.(data);
          setHeaders(response.headers);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [path, token, signOut, attempt, onLoaded]);

  return { items: loadedPath === path ? items : null, headers, error, refresh: () => setAttempt(value => value + 1) };
}
