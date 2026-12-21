import { LoadImageResult } from '../store/types.ts';
import { PathToken } from './path-parser.ts';
export declare function tryExtendBareToken(text: string, token: PathToken, attempt: (path: string) => LoadImageResult): {
    value: string;
    end: number;
    result: LoadImageResult;
};
