// Minimal ZIP writer (store/deflate, fixed timestamps) so builds are repeatable and need no extra tools.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
export function zipFolder(dir, out, prefix = '') {
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile()).sort(), parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(path.posix.join(prefix, f.split(path.sep).join('/'))), raw = fs.readFileSync(path.join(dir, f)), body = zlib.deflateRawSync(raw, { level: 9 }), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(zlib.crc32(raw), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x0314, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE((0o100644 << 16) >>> 0, 38); c.writeUInt32LE(off, 42);
    parts.push(h, name, body); central.push(c, name); off += 30 + name.length + body.length;
  }
  const size = central.reduce((n, b) => n + b.length, 0), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(off, 16); fs.writeFileSync(out, Buffer.concat([...parts, ...central, e]));
}
