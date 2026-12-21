import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

describe("the 1.0.1 release", () => {
  it("the package manifest version reads 1.0.1", () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")) as {
      version: string;
    };

    expect(manifest.version).toBe("1.0.1");
  });

  it("the package manifest names this fork, not the vanished original repository, as its source", () => {
    const manifest = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")) as {
      repository: { url: string };
      homepage: string;
      bugs: { url: string };
    };

    // GLOSSARY.md records that the original author's repository no longer
    // exists, so source fields naming it would send a reader looking for
    // this fork to a dead address instead of the fork's git source.
    expect(manifest.repository.url).toContain("github.com/bradley-mankoff/pi-image-paste");
    expect(manifest.homepage).toContain("github.com/bradley-mankoff/pi-image-paste");
    expect(manifest.bugs.url).toContain("github.com/bradley-mankoff/pi-image-paste");
  });

  it("a reader is told to load this fork from its git source, not from the npm package", () => {
    const readme = readFileSync(join(repoRoot, "README.md"), "utf8");

    // This fork is never published under the npm package name, which
    // belongs to the original author: a reader told to install from npm
    // would get version 1.0.0, and the npm version badge would present
    // that same 1.0.0 as the current version. Naming the git source is
    // the route that reaches this fork's 1.0.1 release instead.
    expect(readme).toContain("pi install git:github.com/bradley-mankoff/pi-image-paste");
    expect(readme).not.toContain("pi install npm:pi-image-paste");
    expect(readme).not.toContain("img.shields.io/npm/v/pi-image-paste");
  });
});
