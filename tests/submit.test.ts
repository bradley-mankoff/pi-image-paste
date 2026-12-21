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

// The entry renderer pi calls for a custom entry, as the fake pi captures
// it: the entry, its render options and pi's theme in, a component (with a
// render(width) method) or undefined out.
type EntryRendererUnderTest = (
  entry: { type: "custom"; customType: string; data?: unknown },
  options: { expanded: boolean },
  theme: unknown,
) => { render(width: number): string[] } | undefined;

// A theme that returns its text unchanged, so rendered lines can be checked
// against the literal words the preview draws.
const identityTheme = {
  fg: (_color: string, text: string) => text,
  bg: (_color: string, text: string) => text,
  bold: (text: string) => text,
};

describe("submit behaviour", () => {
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

  // Paste the small picture and submit it while idle, through the agent
  // starting for the submitted message. Returns the picture's path.
  async function submitIdlePicture(fixture: FakePi): Promise<string> {
    const imagePath = writeSmallPicture();
    fixture.paste(imagePath);
    await fixture.input("Please describe [#image 1]");
    await fixture.beforeAgentStart("Please describe [#image 1]");
    return imagePath;
  }

  // Paste the small picture and submit it while the agent is busy.
  // Returns the transformed input pi delivers for the queued message.
  async function submitBusyPicture(fixture: FakePi, text: string) {
    fixture.paste(writeSmallPicture());
    fixture.setIdle(false);
    return fixture.input(text);
  }

  // Draw the preview entry the fixture captured, through the entry renderer
  // the extension registered, the way pi draws it in the transcript.
  function renderCapturedPreviewEntry(fixture: FakePi, expanded: boolean): string[] {
    const renderer = fixture.entryRenderers.get("image-paste-preview") as
      | EntryRendererUnderTest
      | undefined;
    if (!renderer) {
      throw new Error("fake pi: no entry renderer registered for \"image-paste-preview\"");
    }
    const appended = fixture.appendedEntries[0];
    if (!appended) {
      throw new Error("fake pi: no preview entry was appended to render");
    }
    const component = renderer(
      { type: "custom", customType: appended.customType, data: appended.data },
      { expanded },
      identityTheme,
    );
    if (!component) {
      throw new Error("the registered entry renderer returned no component");
    }
    // A wide pane, so the attached line's long temporary path is drawn
    // whole instead of truncated to the pane width.
    return component.render(200);
  }

  it("an idle submit appends a transcript-only preview entry carrying the submitted placeholders when the agent starts, and sends no preview message", async () => {
    const imagePath = writeSmallPicture();
    pi.paste(imagePath);
    await pi.input("Please describe [#image 1]");

    // The entry is written as the agent starts for the submitted message,
    // where version 1.0.0 returned the preview message instead.
    expect(pi.appendedEntries).toEqual([]);

    const result = await pi.beforeAgentStart("Please describe [#image 1]");

    expect(result).toBeUndefined();
    expect(pi.appendedEntries).toEqual([
      { customType: "image-paste-preview", data: { placeholders: ["[#image 1]"] } },
    ]);
    expect(pi.sentMessages).toEqual([]);
  });

  it("a busy submit appends a transcript-only preview entry carrying the submitted placeholders and queues no follow-up preview message", async () => {
    await submitBusyPicture(pi, "Please describe [#image 1]");

    // The entry is written at submit, where version 1.0.0 queued the
    // preview as a follow-up custom message: a queued steer or follow-up
    // user message never fires before-agent-start when it is delivered, so
    // there is no later point to write the entry at.
    expect(pi.appendedEntries).toEqual([
      { customType: "image-paste-preview", data: { placeholders: ["[#image 1]"] } },
    ]);
    expect(pi.sentMessages).toEqual([]);
  });

  it("a busy submit's transformed input still carries the picture pixels and the prompt text", async () => {
    const result = await submitBusyPicture(pi, "Please describe [#image 1] in context");

    // The transformed input is the queued steer or follow-up user message
    // pi delivers with its pixels once, unchanged by the preview route.
    expect(result).toEqual({
      action: "transform",
      text: "Please describe [#image 1] in context",
      images: [{ type: "image", mimeType: "image/png", data: SMALL_PICTURE_BASE64 }],
    });
  });

  it("the registered entry renderer draws the attached line and the image in raw style", async () => {
    const imagePath = await submitIdlePicture(pi);

    const lines = renderCapturedPreviewEntry(pi, false);
    const drawn = lines.join("\n");

    expect(drawn).toContain(`Attached [#image 1] ${imagePath}`);
    // Pi's image component draws this placeholder line for the picture when
    // the pane has no inline image protocol to draw the pixels with.
    expect(drawn).toContain("[Image: [#image 1]");
  });

  it("the registered entry renderer draws the attached line and the image in collapsible style", async () => {
    const collapsiblePi = createFakePi({
      cwd: dir,
      config: { submittedPreviewStyle: "collapsible" },
    });
    await collapsiblePi.startSession();
    const imagePath = await submitIdlePicture(collapsiblePi);

    const lines = renderCapturedPreviewEntry(collapsiblePi, true);
    const drawn = lines.join("\n");

    expect(drawn).toContain("Attached [#image 1] (ctrl+o to collapse)");
    expect(drawn).toContain(`Attached [#image 1] ${imagePath}`);
    expect(drawn).toContain("[Image: [#image 1]");
  });

  it("the registered entry renderer renders the placeholder text alone when the attachments have left the store", async () => {
    await submitIdlePicture(pi);

    // A new session start empties the attachment store, as a reload or
    // shutdown leaves an old entry's attachments gone.
    await pi.startSession();

    const lines = renderCapturedPreviewEntry(pi, false);
    // Pi's text component pads its lines to the pane width; trimmed, the
    // placeholder text is all that is drawn.
    expect(lines.map((line) => line.trim())).toEqual(["[#image 1]"]);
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
