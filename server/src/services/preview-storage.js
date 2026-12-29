import { mkdir, realpath, mkdtemp, open, lstat } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = fileURLToPath(new URL('../..', import.meta.url));
const sourceRoot = join(serverRoot, 'src');
const contains = (root, path) => {
  const rel = relative(root, path);
  return (
    rel === '' ||
    (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel))
  );
};
export async function storageRoot(config) {
  const root = resolve(serverRoot, config.uploadDir ?? 'uploads');
  if (contains(sourceRoot, root))
    throw new Error('UPLOAD_DIR must be outside server/src');
  await mkdir(root, { recursive: true });
  const canonical = await realpath(root);
  if (contains(await realpath(sourceRoot), canonical))
    throw new Error('UPLOAD_DIR must be outside server/src');
  return canonical;
}
export async function batchDirectory(config) {
  const root = await storageRoot(config);
  const path = await mkdtemp(join(root, 'batch-'));
  return { path, key: relative(root, path).split(sep).join('/') };
}
export function detectImage(bytes) {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'image/png';
  if (
    bytes.length >= 3 &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255
  )
    return 'image/jpeg';
  if (
    bytes.length >= 16 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16))
  )
    return 'image/webp';
  return null;
}
export async function fileType(path) {
  const handle = await open(path, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const { bytesRead } = await handle.read(buffer, 0, 16, 0);
    return detectImage(buffer.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
}
export async function privateFile(config, key) {
  const root = await storageRoot(config),
    path = resolve(root, key);
  if (!contains(root, path) || path === root)
    throw new Error('Invalid storage key');
  const canonical = await realpath(path);
  if (!contains(root, canonical) || !(await lstat(path)).isFile())
    throw new Error('Invalid stored file');
  return canonical;
}
