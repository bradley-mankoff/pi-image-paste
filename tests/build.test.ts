import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readPackageManifest } from "./manifest.ts";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

// The declared build runs in a temporary copy outside the repository tree
// rather than in the repository root. The earlier form deleted the tracked
// dist outputs in the root and then built there with no save and restore,
// so a failed nested build left committed dist files deleted. A copy
// outside the tree cannot damage it on either path: its dist starts empty,
// so the outputs asserted below are still proved to come from this run of
// the declared build command, and a failed build damages only the copy,
// which the test discards.
function makeBuildCopy(): string {
  const buildCopy = mkdtempSync(join(tmpdir(), "pi-image-paste-build-test-"));
  try {
    // Copy the whole tree except the repository itself, the installed
    // dependencies and any earlier build outputs, rather than listing the
    // build's input files here: a new input the build grows to need (a
    // config the vite config imports, a tsconfig it extends) is then copied
    // without this list having to change in step, and dist starts empty so
    // the outputs asserted below still prove this run produced them.
    cpSync(repoRoot, buildCopy, {
      recursive: true,
      filter: (source) => {
        const pathInTree = relative(repoRoot, source);
        if (pathInTree === "") return true;
        const [topLevel] = pathInTree.split(sep);
        return topLevel !== ".git" && topLevel !== "node_modules" && topLevel !== "dist";
      },
    });
    // Reuse the installed dependencies instead of copying node_modules for
    // every run. The link is removed before the copy is deleted below, so
    // discarding the copy can never follow it into the repository.
    const nodeModules = join(repoRoot, "node_modules");
    if (existsSync(nodeModules)) {
      symlinkSync(nodeModules, join(buildCopy, "node_modules"), "junction");
    }
    return buildCopy;
  } catch (error) {
    removeBuildCopy(buildCopy);
    throw error;
  }
}

function removeBuildCopy(buildCopy: string): void {
  try {
    unlinkSync(join(buildCopy, "node_modules"));
  } catch (error) {
    // Only the absent case is expected: no link was made when
    // node_modules is absent. Any other failure to unlink the link must
    // surface rather than be swallowed, because deleting the copy could
    // then follow the link into the repository.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  rmSync(buildCopy, { recursive: true, force: true });
}

// Make a build copy, hand it to the caller, and discard it afterwards on
// both paths, so neither test repeats the make/try/finally/remove shape.
function withBuildCopy<T>(run: (buildCopy: string) => T): T {
  const buildCopy = makeBuildCopy();
  try {
    return run(buildCopy);
  } finally {
    removeBuildCopy(buildCopy);
  }
}

type DeclaredBuildResult = ReturnType<typeof spawnSync>;

function expectBuildSucceeded(result: DeclaredBuildResult): void {
  expect(
    result.status,
    `${result.error?.message ?? ""}\n${result.stdout}\n${result.stderr}`,
  ).toBe(0);
}

function expectBuildFailed(result: DeclaredBuildResult): void {
  expect(
    result.status,
    `${result.error?.message ?? ""}\n${result.stdout}\n${result.stderr}`,
  ).not.toBe(0);
}

// Run the declared build command itself, not the vite binary behind it, so
// a broken scripts.build in the manifest fails this test. On Windows npm
// is a .cmd shim that spawn cannot launch directly, so it goes through a
// shell there.
function runDeclaredBuild(cwd: string) {
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  return spawnSync(npmCommand, ["run", "build"], {
    cwd,
    encoding: "utf8",
    timeout: 120_000,
    shell: process.platform === "win32",
  });
}

describe("the declared build", () => {
  it("the package manifest entry points and exports are unchanged from version 1.0.0", () => {
    const manifest = readPackageManifest();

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
    const manifest = readPackageManifest();
    const manifestOutputPaths = [manifest.main, manifest.types];
    withBuildCopy((buildCopy) => {
      expectBuildSucceeded(runDeclaredBuild(buildCopy));
      for (const outputPath of manifestOutputPaths) {
        const produced = join(buildCopy, outputPath);
        expect(existsSync(produced), `${outputPath} should be produced by the build`).toBe(true);
        expect(statSync(produced).size).toBeGreaterThan(0);
      }
    });
  }, 180_000);

  it("the repository tree stays clean when the nested build is made to fail", () => {
    const manifest = readPackageManifest();
    const manifestOutputPaths = [manifest.main, manifest.types];
    const readOutputs = () =>
      manifestOutputPaths.map((outputPath) => {
        const output = join(repoRoot, outputPath);
        return existsSync(output) ? readFileSync(output, "utf8") : undefined;
      });
    const outputsBefore = readOutputs();
    // The dist outputs alone would pass vacuously if both were absent, and
    // would miss damage anywhere else in the tree, so the tree's own git
    // status is compared as well: the name of this test promises the tree,
    // and the check must cover the whole tree it promises.
    const readTreeStatus = () => {
      const result = spawnSync("git", ["status", "--porcelain"], {
        cwd: repoRoot,
        encoding: "utf8",
      });
      expect(
        result.status,
        `${result.error?.message ?? ""}\n${result.stdout}\n${result.stderr}`,
      ).toBe(0);
      return result.stdout;
    };
    const treeStatusBefore = readTreeStatus();

    withBuildCopy((buildCopy) => {
      // Break the copy, not the tree: without its entry point the declared
      // build in the copy must fail.
      rmSync(join(buildCopy, "src/index.ts"));
      expectBuildFailed(runDeclaredBuild(buildCopy));

      expect(readOutputs()).toEqual(outputsBefore);
      expect(readTreeStatus()).toBe(treeStatusBefore);
    });
  }, 180_000);
});
