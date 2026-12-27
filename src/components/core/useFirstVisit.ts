import { useEffect, useState } from "react";

const KEY = "control-room.seen";

/**
 * True for the first showing in this browser tab, so the opening animation plays once and not on every return to
 * the Overview. Where the browser refuses the storage, there is no animation.
 */
export function useFirstVisit(): boolean {
  const [first] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === null;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // no storage: `first` is false already
    }
  }, []);
  return first;
}
