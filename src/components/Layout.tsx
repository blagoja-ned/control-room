import { useEffect, useRef } from "react";
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/session";

const links = [
  { to: "/", label: "Overview" },
  { to: "/runs", label: "Runs" },
  { to: "/plan", label: "Plan" },
  { to: "/map", label: "Map" },
  { to: "/projects", label: "Projects" },
];

/** The navigation link an address belongs to: a detail page counts as its list, a part's page as the map. */
export function sectionOf(pathname: string): string | null {
  const first = pathname.split("/")[1] ?? "";
  const path = first === "parts" ? "/map" : `/${first}`;
  return links.some((l) => l.to === path) ? path : null;
}

function SignOut() {
  const { status, client } = useAuth();
  const navigate = useNavigate();
  if (status !== "signed-in" || !client) return null;
  return (
    <button
      type="button"
      className="sign-out"
      onClick={() => {
        void client.signOut().finally(() => navigate("/login", { replace: true }));
      }}
    >
      Sign out
    </button>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const { status } = useAuth();
  const current = sectionOf(pathname);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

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
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <circle className="brand-ring" cx="16" cy="16" r="12.5" pathLength="24" />
            <circle className="brand-core" cx="16" cy="16" r="4.5" />
          </svg>
          Control Room
        </p>
        <nav aria-label="Main">
          <ul>
            {links.map((l) => (
              <li key={l.to}>
                <Link to={l.to} aria-current={l.to === current ? "page" : undefined}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <SignOut />
      </header>
      <main id="main" tabIndex={-1} ref={main}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>Read-only: this site shows the system and sends it nothing.</p>
        {status === "demo" && (
          <p>
            The full version is by invitation: <Link to="/register">see its registration page</Link>.
          </p>
        )}
      </footer>
      <ScrollRestoration />
    </>
  );
}
