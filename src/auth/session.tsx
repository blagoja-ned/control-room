import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AuthClient, AuthSession } from "./client";

// The one React context of the app: who is signed in. Everything else is server data (TanStack Query) or the
// address (search parameters).

/**
 * - loading: the stored session is being read;
 * - signed-in / signed-out: as said;
 * - demo: no sign-in service in this build, and the build serves the recorded snapshot (development, or a build
 *   with VITE_MOCKS=on): the screens open without signing in, with a notice;
 * - unconfigured: no sign-in service and no demo: the protected screens stay closed.
 */
export type AuthStatus = "loading" | "signed-in" | "signed-out" | "demo" | "unconfigured";

export interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  /** null when this build has no sign-in service. */
  client: AuthClient | null;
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

  const value = useMemo<AuthState>(() => {
    if (!client) return { status: demo ? "demo" : "unconfigured", session: null, client };
    if (!loaded) return { status: "loading", session: null, client };
    return { status: session ? "signed-in" : "signed-out", session, client };
  }, [client, demo, loaded, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth is used outside AuthProvider");
  return state;
}

/** True in a demo build. Unlike useAuth it may be used outside the provider (a component tested alone): then false. */
export function useIsDemo(): boolean {
  return useContext(AuthContext)?.status === "demo";
}
