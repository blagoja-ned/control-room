/// <reference types="vite/client" />

interface ImportMetaEnv {
  // "on" serves the recorded snapshot through MSW in a production build too (a demo without a database).
  readonly VITE_MOCKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
