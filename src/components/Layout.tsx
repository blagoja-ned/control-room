import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/session";

const links = [
  { to: "/", label: "Overview", end: true },
  { to: "/runs", label: "Runs", end: false },
  { to: "/plan", label: "Plan", end: false },
  { to: "/map", label: "Map", end: false },
];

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
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  // After a navigation inside the app, focus moves to the new page's content, so a keyboard or screen-reader
  // user starts there instead of at the top of the page. Not on the first load: the browser starts at the top.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    main.current?.focus();
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <p className="brand">Control Room</p>
        <nav aria-label="Main">
          <ul>
            {links.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end}>
                  {l.label}
                </NavLink>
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
        <p className="muted">Read-only: this site shows the system and sends it nothing.</p>
      </footer>
    </>
  );
}
