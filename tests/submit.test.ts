import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createFakePi, type FakePi } from "./fake-pi.ts";
import { noisePng } from "./noise-png.ts";

// The bytes of the small fixture picture: the PNG signature followed by the
// words "pi-image-paste baseline fixture payload". The base64 literal below
// is the known encoding of exactly those bytes, written out in the test so
// the expectation cannot drift with the code that produces it.
const SMALL_PICTURE_BASE64 =
  "iVBORw0KGgpwaS1pbWFnZS1wYXN0ZSBiYXNlbGluZSBmaXh0dXJlIHBheWxvYWQ=";

describe("submit behaviour pinned from version 1.0.0", () => {
  let dir: string;
  let pi: FakePi;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "pi-image-paste-test-"));
    pi = createFakePi({ cwd: dir });
    await pi.startSession();
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function writeSmallPicture(): string {
    const path = join(dir, "picture.png");
    writeFileSync(path, Buffer.from(SMALL_PICTURE_BASE64, "base64"));
    return path;
  }

  it("a pasted image path becomes a placeholder at once", () => {
    const imagePath = writeSmallPicture();

    const result = pi.paste(`describe ${imagePath} please`);

    expect(result?.data).toContain("[#image 1]");
    expect(result?.data).not.toContain(imagePath);
  });

  it("a submit carrying a placeholder attaches the picture pixels and the prompt text to the transformed input", async () => {
    const imagePath = writeSmallPicture();
    pi.paste(imagePath);

    const result = await pi.input("Please describe [#image 1] in context");

    expect(result).toEqual({
      action: "transform",
      text: "Please describe [#image 1] in context",
      images: [{ type: "image", mimeType: "image/png", data: SMALL_PICTURE_BASE64 }],
    });
  });

  it("an idle submit's submitted preview is returned before the agent starts, as in version 1.0.0", async () => {
    const imagePath = writeSmallPicture();
    pi.paste(imagePath);
    await pi.input("Please describe [#image 1]");

    const result = await pi.beforeAgentStart("Please describe [#image 1]");

    expect(result).toEqual({
      message: {
        customType: "image-paste-preview",
        content: "(attachment preview: [#image 1])",
        display: true,
        details: { placeholders: ["[#image 1]"] },
      },
    });
  });

  it("a submit awaits shrinking that is still running and attaches the shrunken picture", async () => {
    const imagePath = join(dir, "big.png");
    const original = noisePng(1200, 800);
    writeFileSync(imagePath, original);
    pi.paste(imagePath);

    // No pause between pasting and submitting: the shrinking the paste
    // started is still running when the submit arrives.
    const result = await pi.input("What is in [#image 1]?");

    expect(result?.action).toBe("transform");
    if (result?.action !== "transform") {
      throw new Error(`expected a transform result, got ${JSON.stringify(result)}`);
    }
    const attached = result.images?.[0];
    // Shrinking a PNG that re-encodes over the size limit produces a JPEG
    // (base64 of a JPEG starts "/9j/"); the pasted PNG pixels surviving
    // unchanged would mean the submit did not wait for the shrinking.
    expect(attached?.mimeType).toBe("image/jpeg");
    expect(attached?.data.startsWith("/9j/")).toBe(true);
    expect(attached?.data).not.toBe(original.toString("base64"));
  }, 30_000);
});
