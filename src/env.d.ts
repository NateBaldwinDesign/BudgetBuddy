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
