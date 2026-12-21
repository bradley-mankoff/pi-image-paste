import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

interface PackageManifest {
  main: string;
  types: string;
  exports: Record<string, unknown>;
}

function readManifest(): PackageManifest {
  return JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")) as PackageManifest;
}

describe("the declared build", () => {
  it("the package manifest entry points and exports are unchanged from version 1.0.0", () => {
    const manifest = readManifest();

    expect(manifest.main).toBe("./dist/index.js");
    expect(manifest.types).toBe("./dist/src/index.d.ts");
    expect(manifest.exports).toEqual({
      ".": {
        types: "./dist/src/index.d.ts",
        default: "./dist/index.js",
      },
      "./package.json": "./package.json",
    });
  });

  it("npm run build produces the entry point and type declarations the manifest names", () => {
    const manifest = readManifest();
    const manifestOutputPaths = [manifest.main, manifest.types];

    // Remove outputs from any earlier build, so their existence below
    // proves that this run of the declared build command produced them
    // rather than a stale file left in dist/.
    for (const outputPath of manifestOutputPaths) {
      rmSync(join(repoRoot, outputPath), { force: true });
    }

    // Run the declared build command itself, not the vite binary behind
    // it, so a broken scripts.build in the manifest fails this test.
    // On Windows npm is a .cmd shim that spawn cannot launch directly,
    // so it goes through a shell there.
    const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
    const result = spawnSync(npmCommand, ["run", "build"], {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 120_000,
      shell: process.platform === "win32",
    });

    expect(
      result.status,
      `${result.error?.message ?? ""}\n${result.stdout}\n${result.stderr}`,
    ).toBe(0);
    for (const outputPath of manifestOutputPaths) {
      const produced = join(repoRoot, outputPath);
      expect(existsSync(produced), `${outputPath} should be produced by the build`).toBe(true);
      expect(statSync(produced).size).toBeGreaterThan(0);
    }
  }, 180_000);
});
