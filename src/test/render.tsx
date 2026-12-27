import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createBrowserRouter, createMemoryRouter, RouterProvider } from "react-router";
import type { AuthClient } from "../auth/client";
import { AuthProvider } from "../auth/session";
import { routes } from "../routes";
import { fakeAuth } from "./fakeAuth";

/** A fresh client per test, without retries, so an error shows at once and nothing is shared between tests. */
export function testQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

export interface RenderOptions {
  /** The sign-in service; by default a fake with a signed-in user. null: a build without one. */
  auth?: AuthClient | null;
  /** As main.tsx's flag: a build that serves the recorded snapshot (only matters when auth is null). */
  demo?: boolean;
  /** Use the window's own address and history, as main.tsx does; "reload" keeps its present entry, not `path`. */
  browser?: boolean | "reload";
}

/** The whole app (the route table) at `path`, as the browser would show it. */
export function renderAt(path: string, client: QueryClient = testQueryClient(), options: RenderOptions = {}) {
  const auth = options.auth === undefined ? fakeAuth() : options.auth;
  // A fresh entry, without the state an earlier test left: as a link opened in a new tab.
  if (options.browser === true) window.history.pushState(null, "", path);
  const router = options.browser ? createBrowserRouter(routes) : createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AuthProvider client={auth} demo={options.demo ?? false}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthProvider>,
  );
  return { router, client, auth };
}
