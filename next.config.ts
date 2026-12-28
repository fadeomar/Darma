import type { NextConfig } from "next";
import path from "node:path";

// Browser-only stub for the Node built-ins referenced by the Piper/ONNX WASM
// glue behind /tools/text-to-speech. See src/lib/emptyNodeModule.js.
const emptyNodeModule = "./src/lib/emptyNodeModule.js";

const nextConfig: NextConfig = {
  // Pin the Turbopack workspace root to this project directory. Without this,
  // Next 16 can mis-infer the root and crash with a Turbopack panic
  // ("couldn't find next/package.json from .../src/app").
  turbopack: {
    root: path.resolve(process.cwd()),
    // The Piper/ONNX WASM glue behind /tools/text-to-speech ships an Emscripten
    // bundle with a dead `ENVIRONMENT_IS_NODE` branch. It never runs in a
    // browser, but the bundler still resolves its `require()` calls, so these
    // are stubbed for the browser condition only - server code is unaffected.
    // Kept project-relative: Turbopack resolves these against `turbopack.root`
    // above, so it works on Vercel (/vercel/path0) and Windows alike. An
    // absolute `path.resolve()` value breaks the Vercel build.
    resolveAlias: {
      fs: { browser: emptyNodeModule },
      path: { browser: emptyNodeModule },
      crypto: { browser: emptyNodeModule },
      // The HarfBuzz WASM glue (PDF text shaping) has the same dead Node branch.
      module: { browser: emptyNodeModule },
    },
  },
  outputFileTracingIncludes: {
    "/*": [
      "./content/explorer/manifest.json",
      "./content/explorer/catalog.json",
      "./content/explorer/items/**/*.json",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "assets.justinmind.com",
        port: "", // Leave empty unless a specific port is used
        pathname: "/**", // Allows all paths under this domain
      },
    ],
  },
  async headers() {
    return [{ source: "/pdf-engines/:path*", headers: [
      // The folder name has a version, so a new engine gets a new address.
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
    ] }, { source: "/svg-library/:path*", headers: [
      { key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'none'; object-src 'none'; base-uri 'none'; sandbox" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ] }, { source: "/minipaint/:path*", headers: [
      { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https: http:; connect-src 'self' https: http:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }, { source: "/darma-games/:path*", headers: [
      // These files run inside the game pages. Only the game pages belong in search results.
      { key: "X-Robots-Tag", value: "noindex" },
    ] }];
  },
  async redirects() {
    // These lists were made from PDF Studio's tags. The PDF Center replaces them.
    return ["pdf", "documents", "merge", "sign", "extract", "reorder"].map((tag) => ({
      source: `/tools/category/${tag}`,
      destination: "/tools/pdf-center",
      permanent: true,
    }));
  },
  async rewrites() {
    return [
      {
        source: "/element",
        destination: "/", // Rewrite /element to home page
      },
    ];
  },
};

export default nextConfig;
