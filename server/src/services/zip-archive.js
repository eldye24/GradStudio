import { createHash } from 'node:crypto';

export const archiveLimit = 104857600;
const bad = () => {
  throw new Error('Unsupported or malformed ZIP');
};

// PKWARE APPNOTE 4.3.7, 4.3.12, 4.3.16. Structural validation only;
// never decompress/extract untrusted entries on the server.
// https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT
export async function inspectArchive(handle) {
  const size = (await handle.stat()).size;
  if (size < 22 || size > archiveLimit) bad();
  const read = async (length, offset) => {
    if (length < 0 || offset < 0 || offset + length > size) bad();
    const bytes = Buffer.alloc(length);
    let used = 0;
    while (used < length) {
      const result = await handle.read(
        bytes,
        used,
        length - used,
        offset + used,
      );
      if (!result.bytesRead) bad();
      used += result.bytesRead;
    }
    return bytes;
  };
  const tailStart = Math.max(0, size - 65557);
  const tail = await read(size - tailStart, tailStart);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (
      tail.readUInt32LE(i) === 0x06054b50 &&
      i + 22 + tail.readUInt16LE(i + 20) === tail.length
    ) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) bad();
  const end = tail.subarray(eocd);
  const count = end.readUInt16LE(10);
  const dirSize = end.readUInt32LE(12),
    dirOffset = end.readUInt32LE(16);
  if (
    end.readUInt16LE(4) !== 0 ||
    end.readUInt16LE(6) !== 0 ||
    end.readUInt16LE(8) !== count ||
    !count ||
    count > 10000 ||
    dirSize > 8 * 1024 * 1024 ||
    dirOffset + dirSize !== tailStart + eocd
  )
    bad();
  const directory = await read(dirSize, dirOffset);
  let cursor = 0;
  const ranges = [];
  for (let index = 0; index < count; index++) {
    if (
      cursor + 46 > directory.length ||
      directory.readUInt32LE(cursor) !== 0x02014b50
    )
      bad();
    const entry = directory.subarray(cursor);
    const flags = entry.readUInt16LE(8),
      method = entry.readUInt16LE(10);
    const packed = entry.readUInt32LE(20),
      unpacked = entry.readUInt32LE(24);
    const nameSize = entry.readUInt16LE(28),
      extraSize = entry.readUInt16LE(30),
      commentSize = entry.readUInt16LE(32);
    const localOffset = entry.readUInt32LE(42);
    const next = cursor + 46 + nameSize + extraSize + commentSize;
    if (
      next > directory.length ||
      !nameSize ||
      flags & (1 | 64 | 8192) ||
      ![0, 8].includes(method) ||
      packed === 0xffffffff ||
      unpacked === 0xffffffff ||
      entry.readUInt16LE(34) !== 0 ||
      localOffset === 0xffffffff
    )
      bad();
    const name = entry.subarray(46, 46 + nameSize),
      text = name.toString('utf8').replaceAll('\\', '/');
    if (
      text.startsWith('/') ||
      text.includes(':') ||
      text.includes('\0') ||
      text.split('/').some((p) => p === '..' || p === '.')
    )
      bad();
    if (((entry.readUInt32LE(38) >>> 16) & 0xf000) === 0xa000) bad();
    const local = await read(30, localOffset);
    const localNameSize = local.readUInt16LE(26),
      localExtraSize = local.readUInt16LE(28);
    const dataStart = localOffset + 30 + localNameSize + localExtraSize;
    if (
      local.readUInt32LE(0) !== 0x04034b50 ||
      local.readUInt16LE(6) !== flags ||
      local.readUInt16LE(8) !== method ||
      localNameSize !== nameSize ||
      dataStart + packed > dirOffset ||
      !(await read(localNameSize, localOffset + 30)).equals(name)
    )
      bad();
    if (
      !(flags & 8) &&
      (local.readUInt32LE(14) !== entry.readUInt32LE(16) ||
        local.readUInt32LE(18) !== packed ||
        local.readUInt32LE(22) !== unpacked)
    )
      bad();
    if (method === 0 && packed !== unpacked) bad();
    ranges.push([localOffset, dataStart + packed]);
    cursor = next;
  }
  if (cursor !== directory.length) bad();
  ranges.sort((a, b) => a[0] - b[0]);
  if (ranges[0][0] !== 0 || ranges.some((r, i) => i && r[0] < ranges[i - 1][1]))
    bad();
  const hash = createHash('sha256');
  const chunk = Buffer.alloc(65536);
  for (let offset = 0; offset < size; ) {
    const { bytesRead } = await handle.read(
      chunk,
      0,
      Math.min(chunk.length, size - offset),
      offset,
    );
    if (!bytesRead) bad();
    hash.update(chunk.subarray(0, bytesRead));
    offset += bytesRead;
  }
  return { size, sha256: hash.digest('hex') };
}
