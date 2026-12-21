import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The package manifest, in the shape the build and release tests read.
// One reader lives here so both tests judge the same parsed manifest
// instead of each repeating its own JSON.parse of package.json.
export interface PackageManifest {
  version: string;
  main: string;
  types: string;
  exports: Record<string, unknown>;
  repository: { url: string };
  homepage: string;
  bugs: { url: string };
}

export function readPackageManifest(): PackageManifest {
  const repoRoot = fileURLToPath(new URL("..", import.meta.url));
  return JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")) as PackageManifest;
}
