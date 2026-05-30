import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Self-contained build: .next/standalone bundles server.js + traced node_modules,
  // so the server runs `node server.js` without npm install or a rebuild.
  output: "standalone",
  // Pin the tracing root to this project, otherwise the repo-root package-lock.json
  // makes Next nest the bundle under .next/standalone/web/.
  outputFileTracingRoot: path.join(process.cwd()),
  typescript: {
    // @assistant-ui/core ships raw .ts source with broken types
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
