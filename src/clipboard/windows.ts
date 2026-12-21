import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { detectImageMimeType } from "../mime.ts";
import { dimensionsForImage } from "../ingest/loader.ts";
import type { LoadedImage } from "../store/types.ts";

export type ClipboardImageResult =
  | { ok: true; image: LoadedImage }
  | {
      ok: false;
      reason: "empty" | "unsupported-platform" | "too-large" | "unsupported" | "read-error";
      detail?: string;
    };

export function resolvePowerShell(): string | null {
  if (process.platform === "win32") {
    // Prefer PowerShell 7 (pwsh) over legacy Windows PowerShell
    try {
      const result = spawnSync("pwsh", ["-Command", "exit 0"], { timeout: 1000 });
      if (result.status === 0) return "pwsh";
    } catch {
      // pwsh not available
    }
    return "powershell.exe";
  }

  // WSL: try PowerShell 7 first, then fallback to Windows PowerShell
  const candidates = [
    "/mnt/c/Program Files/PowerShell/7/pwsh.exe",
    "/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe",
    "/mnt/c/WINDOWS/System32/WindowsPowerShell/v1.0/powershell.exe",
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return "powershell.exe";
}

export function isWSL(): boolean {
  try {
    return /microsoft|wsl/i.test(readFileSync("/proc/version", "utf8"));
  } catch {
    return false;
  }
}

export function readWindowsClipboardImage(maxBytes: number): ClipboardImageResult {
  const exe = resolvePowerShell();
  if (!exe) return { ok: false, reason: "unsupported-platform" };

  const script = [
    "$ErrorActionPreference = 'Stop'",
    "Add-Type -AssemblyName System.Windows.Forms | Out-Null",
    "Add-Type -AssemblyName System.Drawing | Out-Null",
    "$img = [System.Windows.Forms.Clipboard]::GetImage()",
    "if ($img -eq $null) { exit 2 }",
    "$ms = New-Object System.IO.MemoryStream",
    "$img.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)",
    "[Console]::Out.Write([Convert]::ToBase64String($ms.ToArray()))",
  ].join("; ");

  try {
    const result = spawnSync(exe, ["-NoProfile", "-NonInteractive", "-STA", "-Command", script], {
      timeout: 5000,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    if (result.status === 2) return { ok: false, reason: "empty" };
    if (result.status !== 0) {
      const detail = (result.stderr || "").trim() || `PowerShell exited with code ${result.status}`;
      return { ok: false, reason: "read-error", detail };
    }

    const data = (result.stdout || "").trim();
    if (!data) return { ok: false, reason: "empty" };

    const bytes = Buffer.from(data, "base64");
    if (bytes.length === 0) return { ok: false, reason: "empty" };
    if (bytes.length > maxBytes) return { ok: false, reason: "too-large" };

    const mimeType = detectImageMimeType(bytes);
    if (!mimeType) return { ok: false, reason: "unsupported" };

    return {
      ok: true,
      image: {
        originalPath: "clipboard.png",
        mimeType,
        data,
        dimensions: dimensionsForImage(data, mimeType),
      },
    };
  } catch (err) {
    return {
      ok: false,
      reason: "read-error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}
