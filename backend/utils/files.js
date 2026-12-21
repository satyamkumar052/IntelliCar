import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, unlink } from 'node:fs/promises';

export function uploadRoot() {
  return path.resolve(process.env.UPLOAD_DIR || fileURLToPath(new URL('../uploads', import.meta.url)));
}
export async function prepareUploads() {
  const root = uploadRoot();
  await mkdir(root, { recursive: true, mode: 0o700 });
  return root;
}

// Existing records contain a virtual /uploads/ prefix. Only accept a single local filename.
export function localFile(url) {
  const filename = /^\/uploads\/([a-z0-9_-]+\.(?:jpe?g|png|pdf))$/i.exec(url)?.[1];
  return filename ? path.join(uploadRoot(), filename) : null;
}
export async function removeFile(url) {
  const file = localFile(url);
  if (file) await unlink(file).catch(err => {
    if (err.code !== 'ENOENT') console.error('Upload cleanup failed:', err.code, path.basename(file));
  });
}
