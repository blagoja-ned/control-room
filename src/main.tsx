import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { authFromEnv } from "./auth/client";
import { AuthProvider } from "./auth/session";
import { makeQueryClient } from "./data/useSnapshot";
import { routes } from "./routes";
import "./styles.css";

// The recorded snapshot is served by MSW in development, and in a build only when VITE_MOCKS is "on".
// Loaded on demand, so a build without mocks carries neither MSW nor the fixture.
const mocks = import.meta.env.DEV || import.meta.env.VITE_MOCKS === "on";

async function startMocks(): Promise<void> {
  if (!mocks) return;
  const { worker } = await import("./mocks/browser");
  await worker.start({ onUnhandledFrame: "bypass", quiet: true });
}

const root = document.getElementById("root");
if (!root) throw new Error("the page has no #root element");

const router = createBrowserRouter(routes);
const queryClient = makeQueryClient();
// The sign-in service from the build's environment; without one, a build with mocks runs as a demo.
const auth = authFromEnv(import.meta.env);

void startMocks().then(() => {
  createRoot(root).render(
    <StrictMode>
      <AuthProvider client={auth} demo={mocks}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AuthProvider>
    </StrictMode>,
  );
});
