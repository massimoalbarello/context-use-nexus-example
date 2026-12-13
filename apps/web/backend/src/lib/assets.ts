import { resolve } from 'node:path';
import { readAssets } from '@context-use/context-use/embedded-files';

declare const PUBLIC_FRONTEND_DIR_NAME: string;
export function getPublicAssets() {
  const folderName =
    typeof PUBLIC_FRONTEND_DIR_NAME === 'undefined' ? 'public' : PUBLIC_FRONTEND_DIR_NAME;
  return readAssets({ folderName, folder: resolve(process.cwd(), folderName) });
}
