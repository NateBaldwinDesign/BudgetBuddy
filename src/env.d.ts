interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_GOOGLE_API_KEY?: string;
  readonly VITE_GOOGLE_APP_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** SHA-256 codes of the allowed Google accounts, made at build time from ALLOWED_EMAILS (vite.config.ts). */
declare const __ALLOWED_EMAIL_HASHES__: readonly string[];

/** The published change's date (YYYY-MM-DD) and short commit code, made at build time (vite.config.ts). */
declare const __APP_VERSION__: { readonly date: string; readonly commit: string };
