/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin, e.g. https://zitere-api.fly.dev. Empty when the backend serves the app. */
  readonly VITE_API_URL?: string
}
