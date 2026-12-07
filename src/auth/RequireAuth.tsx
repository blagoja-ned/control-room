import { Navigate, Outlet, useLocation } from "react-router";
import { Loading } from "../components/states";
import { loginPath } from "./redirect";
import { useAuth } from "./session";

/** The protected screens: shown when signed in (or in a demo build); otherwise to the sign-in page and back. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  switch (status) {
    case "loading":
      return <Loading what="your session" />;
    case "signed-in":
      return <Outlet />;
    case "demo":
      return (
        <>
          <p role="note" className="state state-demo">
            Demo: this build has no sign-in and shows a recorded snapshot of the system.
          </p>
          <Outlet />
        </>
      );
    case "unconfigured":
      return (
        <div role="alert" className="state state-error">
          <p>
            <strong>Sign-in is not set up on this site yet,</strong> so its pages cannot be shown.
          </p>
        </div>
      );
    case "signed-out":
      return <Navigate to={loginPath(location.pathname + location.search)} replace />;
  }
}
