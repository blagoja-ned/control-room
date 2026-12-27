// The key with which a function of this project reaches its own database. Supabase gives it to the function itself: in
// newer projects as a JSON dictionary of named secret keys (SUPABASE_SECRET_KEYS, the one named "default"), in older
// ones as SUPABASE_SERVICE_ROLE_KEY, which Supabase is retiring. It never leaves Supabase. Without either: "".
export function serviceKey(secretKeys: string | undefined, legacy: string | undefined): string {
  try {
    const named: unknown = JSON.parse(secretKeys ?? "");
    if (typeof named === "object" && named !== null) {
      const key = (named as Record<string, unknown>).default;
      if (typeof key === "string" && key !== "") return key;
    }
  } catch {
    // Not set, or not JSON: the older key is used.
  }
  return legacy ?? "";
}
