/// <reference types="vite/client" />

interface ImportMetaEnv {
  // "on" serves the recorded snapshot through MSW in a production build too: the demo, alone or beside the sign-in.
  readonly VITE_MOCKS?: string;
  // The Supabase project's URL and anon key, set in the host's settings at build time, never in a file. Both are
  // public by design (they ship inside the site); without them the site has no sign-in.
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
