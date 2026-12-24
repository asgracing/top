import {resolve} from 'node:path';
import {assertArchiveScratchPath} from './workspace-scratch.mjs';

export const root = resolve(import.meta.dirname, '..');
/** Where the finished site is put; another place must be a temporary folder of the project. */
export const dist = resolve(process.env.ASG_DIST_OUTPUT_DIR || resolve(root, 'dist'));
if (dist !== resolve(root, 'dist')) assertArchiveScratchPath(dist);
