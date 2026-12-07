import { vi } from "vitest";
import type { AuthClient, AuthSession, InviteCheck, InviteRedeem, SignInResult } from "../auth/client";

/** A test's sign-in service: one user, one valid invite key, every call a spy. Nothing leaves the test. */
export interface FakeAuth extends AuthClient {
  /** Ends or starts the session from outside, as an expiry or another tab would. */
  setSession(session: AuthSession | null): void;
}

export interface FakeAuthOptions {
  signedIn?: boolean;
  email?: string;
  password?: string;
  /** The one key that the fake's invite function takes (if any). */
  validKey?: string;
  /** Overrides of single answers (an outage, a key that was spent between check and redeem, ...). */
  signInAnswer?: SignInResult;
  checkAnswer?: InviteCheck;
  redeemAnswer?: InviteRedeem;
}

export const FAKE_USER: AuthSession = { userId: "00000000-0000-4000-8000-000000000001" };

export function fakeAuth(options: FakeAuthOptions = {}): FakeAuth {
  const { email = "guest@example.test", password = "correct horse battery", validKey } = options;
  let session: AuthSession | null = options.signedIn === false ? null : FAKE_USER;
  const listeners = new Set<(s: AuthSession | null) => void>();
  const accounts = new Map<string, string>([[email, password]]);
  const spent = new Set<string>();

  const set = (next: AuthSession | null) => {
    session = next;
    listeners.forEach((l) => l(next));
  };

  return {
    setSession: set,
    getSession: vi.fn(async () => session),
    onChange: vi.fn((listener: (s: AuthSession | null) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    signIn: vi.fn(async (e: string, p: string): Promise<SignInResult> => {
      if (options.signInAnswer) return options.signInAnswer;
      if (accounts.get(e) !== p) return "credentials";
      set(FAKE_USER);
      return "ok";
    }),
    signOut: vi.fn(async () => set(null)),
    checkInvite: vi.fn(async (key: string): Promise<InviteCheck> => {
      if (options.checkAnswer) return options.checkAnswer;
      return key === validKey && !spent.has(key) ? "valid" : "invalid";
    }),
    redeemInvite: vi.fn(async (key: string, e: string, p: string): Promise<InviteRedeem> => {
      if (options.redeemAnswer) return options.redeemAnswer;
      if (key !== validKey || spent.has(key)) return "invalid";
      if (accounts.has(e)) return "taken";
      spent.add(key);
      accounts.set(e, p);
      return "created";
    }),
  };
}
