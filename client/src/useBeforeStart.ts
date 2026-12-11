import { useEffect, useState } from "react";

export function useBeforeStart(start: number, enabled: boolean) {
  const [now, setNow] = useState(Date.now);
  const beforeStart = enabled && start > now;

  useEffect(() => {
    if (!beforeStart) return;
    const checkTime = () => setNow(Date.now());
    // Distant events need more than one timeout because browsers cap each delay.
    const timer = window.setTimeout(checkTime, Math.min(start - Date.now(), 2_147_483_647));
    window.addEventListener("focus", checkTime);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", checkTime);
    };
  }, [beforeStart, start, now]);

  return beforeStart;
}
