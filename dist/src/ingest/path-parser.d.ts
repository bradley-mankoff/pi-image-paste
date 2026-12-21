export interface PathToken {
    raw: string;
    value: string;
    start: number;
    end: number;
    bare: boolean;
}
export declare const MAX_BARE_PATH_EXTENSIONS = 8;
export declare function isWindowsDrivePath(value: string): boolean;
export declare function isWindowsUncPath(value: string): boolean;
export declare function isWindowsLikePath(value: string): boolean;
export declare function isPathLike(value: string): boolean;
export declare function startsWithWindowsPath(text: string, index: number): boolean;
export declare function isWsl(): boolean;
export declare function windowsToWslPath(windowsPath: string): string;
export declare function resolveImagePath(input: string, cwd: string): string;
export declare function shellUnescape(input: string): string;
export declare function tokenizePathLikeText(text: string): PathToken[];
