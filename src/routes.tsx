import type { RouteObject } from "react-router";
import { RequireAuth } from "./auth/RequireAuth";
import { Layout } from "./components/Layout";
import { Crash } from "./pages/Crash";
import { Login } from "./pages/Login";
import { PartsMap } from "./pages/Map";
import { NotFound } from "./pages/NotFound";
import { Overview } from "./pages/Overview";
import { PartDetail } from "./pages/PartDetail";
import { Plan } from "./pages/Plan";
import { Projects } from "./pages/Projects";
import { Register } from "./pages/Register";
import { RunDetail } from "./pages/RunDetail";
import { Runs } from "./pages/Runs";
import { StepDetail } from "./pages/StepDetail";

// The one route table: the app's router and the tests both use it. Sign-in, registration and "not found" are open.
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <Crash />, // only if the layout itself fails
    children: [
      {
        // A page that fails is replaced by the crash page; the navigation above it stays.
        errorElement: <Crash />,
        children: [
          {
            // The system's screens: only when signed in (RequireAuth sends anyone else to the sign-in page and back).
            element: <RequireAuth />,
            children: [
              { index: true, element: <Overview /> },
              { path: "runs", element: <Runs /> },
              { path: "runs/:runId", element: <RunDetail /> },
              { path: "plan", element: <Plan /> },
              { path: "plan/:stepId", element: <StepDetail /> },
              { path: "projects", element: <Projects /> },
              { path: "map", element: <PartsMap /> },
              { path: "parts/:partId", element: <PartDetail /> },
            ],
          },
          { path: "login", element: <Login /> },
          { path: "register", element: <Register /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
];
