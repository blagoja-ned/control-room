import { useLocation, useNavigate } from "react-router";
import { sectionOf } from "../data/sections";

/**
 * Is there an earlier page of this site in the tab's history? React Router numbers its entries (`idx` in the
 * browser's own history state, 0 for the first), and the number survives a reload and a redirect. Without a number
 * the answer is no: then Back must not leave the site.
 */
function cameFromThisSite(): boolean {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && "idx" in state && typeof state.idx === "number" && state.idx > 0;
}

/**
 * One step back, as the browser's own button does, so a filtered list is found again as it was left. A page opened
 * directly (a shared link, a new tab) has nothing behind it: there it goes to the list the page belongs to.
 */
export function BackButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <button
      type="button"
      className="back"
      onClick={() => void (cameFromThisSite() ? navigate(-1) : navigate(sectionOf(pathname) ?? "/"))}
    >
      <span aria-hidden="true">←</span> Back
    </button>
  );
}
