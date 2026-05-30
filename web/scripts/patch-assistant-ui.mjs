/**
 * Removes "aui-source" export condition from @assistant-ui packages.
 * This prevents TypeScript from resolving .ts source files instead of .d.ts,
 * which causes type errors with skipLibCheck enabled.
 */
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { readdirSync } from "fs";

const dir = join(process.cwd(), "node_modules/@assistant-ui");
let pkgs;
try {
  pkgs = readdirSync(dir).map((d) => `node_modules/@assistant-ui/${d}/package.json`);
} catch {
  pkgs = [];
}

for (const rel of pkgs) {
  const path = join(process.cwd(), rel);
  try {
    const pkg = JSON.parse(readFileSync(path, "utf-8"));
    let changed = false;

    function removeAuiSource(obj) {
      if (obj && typeof obj === "object") {
        if ("aui-source" in obj) {
          delete obj["aui-source"];
          changed = true;
        }
        for (const v of Object.values(obj)) removeAuiSource(v);
      }
    }

    removeAuiSource(pkg.exports);

    if (changed) {
      writeFileSync(path, JSON.stringify(pkg, null, 2) + "\n");
      console.log(`[patch] Removed aui-source from ${rel}`);
    }
  } catch {
    // Package not installed yet — skip
  }
}
