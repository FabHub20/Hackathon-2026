import "server-only";

/** Address visitors reach the site at: shared links and preview images must be absolute. */
export const PUBLIC_APP_URL = process.env.PUBLIC_APP_URL ?? "http://localhost:3000";
