// Bundles the service worker once, after `next build`, into public/sw.js.
//
// With `cacheComponents`, Next.js ignores route segment config such as `force-static`, so a route
// handler would bundle the worker with esbuild on every request in production, where the
// standalone server has no esbuild. Building it here keeps esbuild a build-time tool only.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// Serwist reads NODE_ENV when it loads: production minifies and precaches the extra entries.
process.env.NODE_ENV ??= "production";

const { createSerwistRoute } = await import("@serwist/turbopack");
// Node strips the types of this dependency-free module (Node 22.18+).
const { defaultLocale } = await import("../lib/i18n/config.ts");

const PUBLIC_DIR = "public";
const OUTPUT_FILES = ["sw.js", "sw.js.map"];

const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() || randomUUID();

// A worker left by a previous build must not precache itself.
await Promise.all(OUTPUT_FILES.map((file) => rm(path.join(PUBLIC_DIR, file), { force: true })));

const { generateStaticParams, GET } = createSerwistRoute({
  // "/" only redirects to a language: precache the default language home page instead.
  additionalPrecacheEntries: [{ url: `/${defaultLocale}`, revision }],
  globIgnores: OUTPUT_FILES.map((file) => `${PUBLIC_DIR}/${file}`),
  swSrc: "app/sw.ts",
  useNativeEsbuild: true,
});

const files = await generateStaticParams();
await mkdir(PUBLIC_DIR, { recursive: true });

for (const { path: file } of files) {
  const response = await GET(new Request(`http://localhost/${file}`), {
    params: Promise.resolve({ path: file }),
  });
  await writeFile(path.join(PUBLIC_DIR, file), await response.text());
  console.log(`Service worker: wrote ${PUBLIC_DIR}/${file}`);
}
