import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { loginPath } from "../auth/redirect";
import { useAuth } from "../auth/session";
import { Backdrop } from "./backdrop/Backdrop";
import { useMotion } from "./backdrop/useMotion";
import { SECTIONS, sectionOf } from "../data/sections";
import { snapshotKey, snapshotKeyOf, useKnownSnapshot } from "../data/useSnapshot";

/** Sign out; or, in a demo beside a sign-in, the way to the sign-in page and back to this one. */
function SessionAction() {
  const { status, client } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  if (!client) return null;
  if (status === "demo" && pathname !== "/login") {
    return (
      <Link to={loginPath(pathname + search)} className="session-action">
        Sign in
      </Link>
    );
  }
  if (status !== "signed-in") return null;
  return (
    <button
      type="button"
      className="session-action"
      onClick={() => {
        void client.signOut().finally(() => navigate("/login", { replace: true }));
      }}
    >
      Sign out
    </button>
  );
}

/** Anything that moves by itself for long can be stopped (WCAG 2.2.2). Not shown where the system asks for stillness. */
function MotionSwitch() {
  const { reduced, still, toggle } = useMotion();
  if (reduced) return null;
  return (
    <button type="button" className="quiet" onClick={toggle}>
      {still ? "Let the background move" : "Stop the background"}
    </button>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const { status } = useAuth();
  const current = sectionOf(pathname);
  const known = useKnownSnapshot();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  // When the session ends, its data goes too: nothing of the system stays in the page behind the sign-in form. The
  // demo and the signed-in pages each drop the other's snapshot.
  const queries = useQueryClient();
  useEffect(() => {
    if (status === "signed-out") void queries.resetQueries({ queryKey: snapshotKey });
    if (status === "signed-in") queries.removeQueries({ queryKey: snapshotKeyOf("recorded") });
    if (status === "demo") queries.removeQueries({ queryKey: snapshotKeyOf("live") });
  }, [status, queries]);

  // After a navigation inside the app, focus moves to the new page's content, so a keyboard or screen-reader
  // user starts there instead of at the top of the page. Not on the first load: the browser starts at the top.
  // The focus does not scroll: ScrollRestoration does that (the top of a new page, the old place after Back).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <Backdrop section={current} />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">
          <Link to="/">
            <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
              <circle className="brand-ring" cx="16" cy="16" r="12.5" pathLength="24" />
              <circle className="brand-core" cx="16" cy="16" r="4.5" />
            </svg>
            Control Room
          </Link>
        </p>
        <nav aria-label="Main">
          <ul>
            {SECTIONS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} aria-current={l.to === current ? "page" : undefined}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <SessionAction />
      </header>
      <main id="main" tabIndex={-1} ref={main}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>Read-only: this site shows the system and sends it nothing.</p>
        {known && (
          <p>Every light drifting behind the pages is one run of the AI agent: its colour shows how the run ended, its trail how long it took.</p>
        )}
        {status === "demo" && (
          <p>
            The full version is by invitation: <Link to="/register">see its registration page</Link>.
          </p>
        )}
        <MotionSwitch />
      </footer>
      <ScrollRestoration />
    </>
  );
}
