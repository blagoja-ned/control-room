import type { RouteObject } from "react-router";
import { Layout } from "./components/Layout";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";
import { Overview } from "./pages/Overview";
import { PartDetail } from "./pages/PartDetail";
import { Plan } from "./pages/Plan";
import { Register } from "./pages/Register";
import { RunDetail } from "./pages/RunDetail";
import { Runs } from "./pages/Runs";
import { StepDetail } from "./pages/StepDetail";

// The one route table: the app's router and the tests both use it.
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <Overview /> },
      { path: "runs", element: <Runs /> },
      { path: "runs/:runId", element: <RunDetail /> },
      { path: "plan", element: <Plan /> },
      { path: "plan/:stepId", element: <StepDetail /> },
      { path: "parts/:partId", element: <PartDetail /> },
      { path: "login", element: <Login /> },
      { path: "register", element: <Register /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];
