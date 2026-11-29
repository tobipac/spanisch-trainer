/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** öffentlicher VAPID-Schlüssel für Web Push (Vercel-Umgebungsvariable) */
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}

/** App-Version aus package.json (vite.config.ts). */
declare const __APP_VERSION__: string;
