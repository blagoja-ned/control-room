import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AuthClient, AuthSession } from "./client";

// The one React context of the app: who is signed in. Everything else is server data (TanStack Query) or the
// address (search parameters).

/**
 * - loading: the stored session is being read;
 * - signed-in / signed-out: as said;
 * - demo: the screens open without signing in, with a notice, on the recorded snapshot. Only in a build that serves it
 *   (development, or VITE_MOCKS=on): at once when the build has no sign-in service, else when a signed-out visitor
 *   asks for it on the sign-in page. A session always wins over it;
 * - unconfigured: no sign-in service and no demo: the protected screens stay closed.
 */
export type AuthStatus = "loading" | "signed-in" | "signed-out" | "demo" | "unconfigured";

export interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  /** null when this build has no sign-in service. */
  client: AuthClient | null;
  /** Opens the demo for a signed-out visitor; null when this build has no demo beside its sign-in. */
  openDemo: (() => void) | null;
}

// The visitor's choice lasts as long as the tab, so a refreshed page or a link opened by hand stays in the demo.
const DEMO_KEY = "control-room.demo";

function readDemoChoice(): boolean {
  try {
    return sessionStorage.getItem(DEMO_KEY) === "1";
  } catch {
    return false; // no storage: the choice lasts as long as the page
  }
}

function keepDemoChoice(chosen: boolean): void {
  try {
    if (chosen) sessionStorage.setItem(DEMO_KEY, "1");
    else sessionStorage.removeItem(DEMO_KEY);
  } catch {
    // see readDemoChoice
  }
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({
  client,
  demo,
  children,
}: {
  client: AuthClient | null;
  demo: boolean;
  children: ReactNode;
}) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [demoChosen, setDemoChosen] = useState(readDemoChoice);

  useEffect(() => {
    if (!client) return;
    let live = true;
    // A change that arrives while the stored session is still being read wins over what the read returns.
    let changed = false;
    const stop = client.onChange((next) => {
      changed = true;
      if (!live) return;
      setSession(next);
      setLoaded(true);
    });
    client
      .getSession()
      .catch(() => null)
      .then((stored) => {
        if (!live || changed) return;
        setSession(stored);
        setLoaded(true);
      });
    return () => {
      live = false;
      stop();
    };
  }, [client]);

  const chooseDemo = useCallback(() => {
    keepDemoChoice(true);
    setDemoChosen(true);
  }, []);

  // Signing in ends the demo, so signing out leads to the sign-in page and not back into it.
  useEffect(() => {
    if (!session) return;
    keepDemoChoice(false);
    setDemoChosen(false);
  }, [session]);

  const value = useMemo<AuthState>(() => {
    if (!client) return { status: demo ? "demo" : "unconfigured", session: null, client, openDemo: null };
    const openDemo = demo ? chooseDemo : null;
    if (!loaded) return { status: "loading", session: null, client, openDemo };
    if (session) return { status: "signed-in", session, client, openDemo };
    return { status: demo && demoChosen ? "demo" : "signed-out", session, client, openDemo };
  }, [client, demo, demoChosen, chooseDemo, loaded, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth is used outside AuthProvider");
  return state;
}

/** True while the demo is shown. Unlike useAuth it may be used outside the provider (a component tested alone): then false. */
export function useIsDemo(): boolean {
  return useContext(AuthContext)?.status === "demo";
}
