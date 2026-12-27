import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { backendFromEnv } from "./auth/client";
import { AuthProvider } from "./auth/session";
import { setSnapshotSource } from "./data/api";
import { makeQueryClient } from "./data/useSnapshot";
import { routes } from "./routes";
import "./styles/index.css";

// The recorded snapshot is served by MSW in development, and in a build only when VITE_MOCKS is "on".
// Loaded on demand, so a build without mocks carries neither MSW nor the fixture.
const mocks = import.meta.env.DEV || import.meta.env.VITE_MOCKS === "on";

const root = document.getElementById("root");
if (!root) throw new Error("the page has no #root element");

const router = createBrowserRouter(routes);
const queryClient = makeQueryClient();

async function start(root: HTMLElement): Promise<void> {
  if (mocks) await (await import("./mocks/start")).startMocks();
  // Sign-in and database from the build's environment. A build with mocks has the demo too: alone without them, beside
  // the sign-in with them.
  const backend = await backendFromEnv(import.meta.env);
  if (backend) setSnapshotSource("live", backend.snapshots);
  createRoot(root).render(
    <StrictMode>
      <AuthProvider client={backend?.auth ?? null} demo={mocks}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AuthProvider>
    </StrictMode>,
  );
}

void start(root);
