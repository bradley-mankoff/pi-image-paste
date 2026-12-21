import { homedir } from "node:os";
import { isAbsolute, resolve } from "node:path";
import { platform } from "node:process";
import { readFileSync } from "node:fs";

export interface PathToken {
  raw: string;
  value: string;
  start: number;
  end: number;
  bare: boolean;
}

export const MAX_BARE_PATH_EXTENSIONS = 8;

const WINDOWS_DRIVE_PATH = /^([a-zA-Z]):[\\/](.*)$/;

export function isWindowsDrivePath(value: string): boolean {
  return WINDOWS_DRIVE_PATH.test(value);
}

export function isWindowsUncPath(value: string): boolean {
  return value.startsWith("\\\\") && value.length > 2;
}

export function isWindowsLikePath(value: string): boolean {
  return isWindowsDrivePath(value) || isWindowsUncPath(value);
}

export function isPathLike(value: string): boolean {
  return (
    value.startsWith("/") ||
    value.startsWith("~/") ||
    value === "~" ||
    value.startsWith("./") ||
    value.startsWith("../") ||
    isWindowsLikePath(value)
  );
}

export function startsWithWindowsPath(text: string, index: number): boolean {
  if (
    index + 2 < text.length &&
    /[a-zA-Z]/.test(text[index]!) &&
    text[index + 1] === ":" &&
    (text[index + 2] === "\\" || text[index + 2] === "/")
  ) {
    return true;
  }
  if (index + 1 < text.length && text[index] === "\\" && text[index + 1] === "\\") {
    return true;
  }
  return false;
}

let cachedIsWsl: boolean | undefined;
export function isWsl(): boolean {
  if (cachedIsWsl !== undefined) return cachedIsWsl;
  if (platform !== "linux") {
    cachedIsWsl = false;
    return cachedIsWsl;
  }
  if (process.env.WSL_DISTRO_NAME || process.env.WSL_INTEROP) {
    cachedIsWsl = true;
    return cachedIsWsl;
  }
  try {
    const release = readFileSync("/proc/version", "utf8");
    cachedIsWsl = /microsoft|wsl/i.test(release);
  } catch {
    cachedIsWsl = false;
  }
  return cachedIsWsl;
}

export function windowsToWslPath(windowsPath: string): string {
  const driveMatch = WINDOWS_DRIVE_PATH.exec(windowsPath);
  if (driveMatch) {
    const drive = driveMatch[1]!.toLowerCase();
    const rest = driveMatch[2]!.replace(/\\/g, "/");
    return rest.length > 0 ? `/mnt/${drive}/${rest}` : `/mnt/${drive}`;
  }
  if (isWindowsUncPath(windowsPath)) {
    return windowsPath.replace(/\\/g, "/");
  }
  return windowsPath;
}

export function resolveImagePath(input: string, cwd: string): string {
  if (input === "~") return homedir();
  if (input.startsWith("~/")) return resolve(homedir(), input.slice(2));
  if (isWindowsLikePath(input)) {
    if (platform === "win32") return input;
    if (isWsl()) return windowsToWslPath(input);
    return input;
  }
  if (isAbsolute(input)) return input;
  return resolve(cwd, input);
}

export function shellUnescape(input: string): string {
  let result = "";
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    if (char === "\\" && i + 1 < input.length) {
      result += input[++i]!;
    } else {
      result += char;
    }
  }
  return result;
}

export function tokenizePathLikeText(text: string): PathToken[] {
  const tokens: PathToken[] = [];
  let index = 0;

  while (index < text.length) {
    const char = text[index]!;
    if (/\s/.test(char)) {
      index++;
      continue;
    }

    const start = index;
    if (char === "'" || char === '"') {
      const quote = char;
      index++;
      const windowsMode = startsWithWindowsPath(text, index);
      let value = "";
      let closed = false;
      while (index < text.length) {
        const current = text[index]!;
        if (!windowsMode && current === "\\" && quote === '"' && index + 1 < text.length) {
          value += text[index + 1]!;
          index += 2;
          continue;
        }
        if (current === quote) {
          index++;
          closed = true;
          break;
        }
        value += current;
        index++;
      }
      if (closed && isPathLike(value))
        tokens.push({ raw: text.slice(start, index), value, start, end: index, bare: false });
      continue;
    }

    const windowsMode = startsWithWindowsPath(text, index);
    let rawValue = "";
    while (index < text.length) {
      const current = text[index]!;
      if (/\s/.test(current)) break;
      if (!windowsMode && current === "\\" && index + 1 < text.length) {
        rawValue += current + text[index + 1]!;
        index += 2;
        continue;
      }
      rawValue += current;
      index++;
    }
    const value = windowsMode ? rawValue : shellUnescape(rawValue);
    if (isPathLike(value)) tokens.push({ raw: rawValue, value, start, end: index, bare: true });
  }

  return tokens;
}
