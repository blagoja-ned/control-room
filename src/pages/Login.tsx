import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Loading } from "../components/states";
import { safeNext } from "../auth/redirect";
import { useAuth } from "../auth/session";

const MESSAGES = {
  credentials: "The e-mail or the password is not right.",
  unavailable: "The sign-in service could not be reached. Try again in a moment.",
} as const;

export function Login() {
  const { status, client } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof MESSAGES | null>(null);

  if (status === "loading") return <Loading what="your session" />;
  if (status === "signed-in" || status === "demo") return <Navigate to={next} replace />;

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
    <section aria-labelledby="page-title" className="narrow">
      <h1 id="page-title">Sign in</h1>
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
    </section>
  );
}
