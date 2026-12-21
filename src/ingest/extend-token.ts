import type { LoadImageResult } from "../store/types.ts";
import { type PathToken, MAX_BARE_PATH_EXTENSIONS } from "./path-parser.ts";
import { shellUnescape, isPathLike } from "./path-parser.ts";

export function tryExtendBareToken(
  text: string,
  token: PathToken,
  attempt: (path: string) => LoadImageResult,
): { value: string; end: number; result: LoadImageResult } {
  let value = token.value;
  let end = token.end;
  let lastResult = attempt(value);
  if (lastResult.ok || lastResult.reason === "too-large" || !token.bare) {
    return { value, end, result: lastResult };
  }

  let scan = end;
  for (let i = 0; i < MAX_BARE_PATH_EXTENSIONS; i++) {
    let wsEnd = scan;
    while (wsEnd < text.length) {
      const ch = text[wsEnd]!;
      if (ch === "\n" || ch === "\r") break;
      if (!/\s/.test(ch)) break;
      wsEnd++;
    }
    if (wsEnd === scan) break;

    let wordEnd = wsEnd;
    while (wordEnd < text.length && !/\s/.test(text[wordEnd]!)) wordEnd++;
    if (wordEnd === wsEnd) break;

    const nextWord = shellUnescape(text.slice(wsEnd, wordEnd));
    if (isPathLike(nextWord)) break;

    const extendedValue = value + text.slice(scan, wsEnd) + nextWord;
    const candidate = attempt(extendedValue);
    scan = wordEnd;
    if (candidate.ok || candidate.reason === "too-large") {
      return { value: extendedValue, end: wordEnd, result: candidate };
    }
    value = extendedValue;
    end = wordEnd;
    lastResult = candidate;
  }

  return { value, end, result: lastResult };
}
