import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Page } from "../components/Page";
import { Loading } from "../components/states";
import { safeNext } from "../auth/redirect";
import { useAuth } from "../auth/session";

const MESSAGES = {
  credentials: "The e-mail or the password is not right.",
  unavailable: "The sign-in service could not be reached. Try again in a moment.",
} as const;

export function Login() {
  const { status, client, openDemo } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof MESSAGES | null>(null);

  if (status === "loading") return <Loading what="your session" />;
  // In a demo without a sign-in service there is nothing to do here; beside one, a visitor of the demo may sign in.
  if (status === "signed-in" || (status === "demo" && !client)) return <Navigate to={next} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || busy) return;
    setBusy(true);
    setProblem(null);
    const result = await client.signIn(email.trim(), password);
    setBusy(false);
    if (result === "ok") {
      navigate(next, { replace: true });
      return;
    }
    setPassword("");
    setProblem(result);
  }

  return (
    <Page title="Sign in" className="narrow">
      {status === "unconfigured" ? (
        <p role="alert" className="state state-error">
          Sign-in is not set up on this site yet.
        </p>
      ) : (
        <form onSubmit={(e) => void submit(e)}>
          {problem && (
            <p role="alert" className="state state-error">
              {MESSAGES[problem]}
            </p>
          )}
          <label htmlFor="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      )}
      <p className="muted">Accounts are by invitation only.</p>
      {openDemo && (
        <section aria-labelledby="login-demo" className="login-demo">
          <h2 id="login-demo">No account?</h2>
          <p>The demo has every page, with a real snapshot of the system that was recorded once.</p>
          <button
            type="button"
            onClick={() => {
              openDemo();
              navigate(next, { replace: true });
            }}
          >
            Look at the demo without signing in
          </button>
        </section>
      )}
    </Page>
  );
}
