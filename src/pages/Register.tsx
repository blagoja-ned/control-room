import { useId, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { Page } from "../components/Page";
import { EMAIL_FORM, EMAIL_MAX, INVITE_KEY_FORM, PASSWORD_MAX_BYTES, PASSWORD_MIN } from "../auth/client";
import { useAuth } from "../auth/session";

// Registration is by invitation only. The page looks like a server error; its one field takes a one-time invite
// key, which the server checks (single use, an end date). Only a valid key opens the sign-up form, and the server
// checks the key again when it makes the account. The key lives in this page's state only, never in the address.
// In the demo the page explains itself, since its visitors have no key.

const KEY_MESSAGES = {
  form: "Error: malformed key.",
  invalid: "Error: key rejected.",
  unavailable: "Error: the key could not be checked. Try again later.",
} as const;

const SIGNUP_MESSAGES = {
  mismatch: "The two passwords are not the same.",
  short: `The password needs at least ${PASSWORD_MIN} characters.`,
  long: `The password is too long (at most ${PASSWORD_MAX_BYTES} bytes).`,
  email: "Enter a whole e-mail address.",
  invalid: "The invite key is no longer valid (used or expired).",
  taken: "An account with this e-mail already exists.",
  weak: "The server refused this password as too weak; choose a longer one.",
  unavailable: "The account could not be made just now. Try again in a moment.",
} as const;

/** What is wrong with a new password, or null. */
export function passwordProblem(password: string, again: string): keyof typeof SIGNUP_MESSAGES | null {
  if ([...password].length < PASSWORD_MIN) return "short";
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return "long";
  if (password !== again) return "mismatch";
  return null;
}

function FakeServerError({ onValid }: { onValid: (key: string) => void }) {
  const { client, status } = useAuth();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof KEY_MESSAGES | null>(null);
  const fieldId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const candidate = key.trim();
    if (!INVITE_KEY_FORM.test(candidate)) {
      setProblem("form");
      return;
    }
    setBusy(true);
    setProblem(null);
    const answer = client ? await client.checkInvite(candidate) : "unavailable";
    setBusy(false);
    if (answer === "valid") onValid(candidate);
    else setProblem(answer);
  }

  return (
    <Page title="500 Internal Server Error" className="fake-500">
      <p>The server encountered an internal error and was unable to complete your request.</p>
      {status === "demo" && (
        <p role="note" className="state state-demo">
          Nothing is broken: this is the registration page, made to look like a server error so that only invited
          guests look twice. Its field takes a one-time invite key.
          {!client && " This demo has no sign-in service, so no key can be checked here."}
        </p>
      )}
      <form onSubmit={(e) => void submit(e)} className="fake-500-form">
        <label htmlFor={fieldId}>Key</label>
        <input
          id={fieldId}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          aria-describedby={problem ? `${fieldId}-problem` : undefined}
        />
        <button type="submit" disabled={busy}>
          {busy ? "…" : "Submit"}
        </button>
        {problem && (
          <p role="alert" id={`${fieldId}-problem`}>
            {KEY_MESSAGES[problem]}
          </p>
        )}
      </form>
    </Page>
  );
}

function SignUp({ inviteKey }: { inviteKey: string }) {
  const { client } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof SIGNUP_MESSAGES | null>(null);
  const [made, setMade] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !client) return;
    const address = email.trim();
    const badEmail = address.length > EMAIL_MAX || !EMAIL_FORM.test(address) ? "email" : null;
    const found = badEmail ?? passwordProblem(password, again);
    if (found) {
      setProblem(found);
      return;
    }
    setBusy(true);
    setProblem(null);
    const result = await client.redeemInvite(inviteKey, address, password);
    if (result !== "created") {
      setBusy(false);
      setProblem(result);
      return;
    }
    setMade(true);
    const signedIn = await client.signIn(address, password);
    setBusy(false);
    if (signedIn === "ok") navigate("/", { replace: true });
  }

  if (made && !busy) {
    return (
      <Page title="Account made" className="narrow">
        <p role="status">
          Your account is ready. <Link to="/login">Sign in</Link>
        </p>
      </Page>
    );
  }

  return (
    <Page title="Create your account" className="narrow">
      <p className="muted">The invite key is valid. It is spent when the account is made.</p>
      <form onSubmit={(e) => void submit(e)}>
        {problem && (
          <p role="alert" className="state state-error">
            {SIGNUP_MESSAGES[problem]}
          </p>
        )}
        <label htmlFor="signup-email">E-mail</label>
        <input
          id="signup-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="signup-password">Password (at least {PASSWORD_MIN} characters)</label>
        <input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <label htmlFor="signup-again">Password again</label>
        <input
          id="signup-again"
          type="password"
          autoComplete="new-password"
          required
          value={again}
          onChange={(e) => setAgain(e.target.value)}
        />
        <button type="submit" disabled={busy}>
          {busy ? "Making the account…" : "Create account"}
        </button>
      </form>
    </Page>
  );
}

export function Register() {
  const { status } = useAuth();
  const [inviteKey, setInviteKey] = useState<string | null>(null);

  if (status === "signed-in") return <Navigate to="/" replace />;
  return inviteKey === null ? <FakeServerError onValid={setInviteKey} /> : <SignUp inviteKey={inviteKey} />;
}
