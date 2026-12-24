import { BlobReader, ZipReader } from '@zip.js/zip.js';

export const MAX_BYTES = 16 * 1024 * 1024;
export const MAX_ENTRIES = 2000;
const MAX_NAME_BYTES = 4096;
export type Encoding = 'utf-8' | 'windows-1256';
export interface NameRecord {
  id: number;
  rawHex: string;
  utf8: string | null;
  windows1256: string;
  utf8Flag: boolean;
  reported: string;
  directory: boolean;
  notes: string[];
}

// Reject oversized, split and ZIP64 archives up front, before zip.js loads the directory.
async function preflight(blob: Blob) {
  if (blob.size > MAX_BYTES) throw new Error('Archive exceeds the 16 MiB inspection limit.');
  const tail = await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer();
  const view = new DataView(tail);
  for (let i = view.byteLength - 22; i >= 0; i--) {
    if (view.getUint32(i, true) !== 0x06054b50 || i + 22 + view.getUint16(i+20,true) !== view.byteLength) continue;
    const disk = view.getUint16(i+4,true);
    const startDisk = view.getUint16(i+6,true);
    const diskCount = view.getUint16(i+8,true);
    const count = view.getUint16(i+10,true);
    const size = view.getUint32(i+12,true);
    const offset = view.getUint32(i+16,true);
    if (disk || startDisk || diskCount !== count || count === 65535 || size === 0xffffffff || offset === 0xffffffff) throw new Error('Split and ZIP64 archives are outside this demo’s scope.');
    if (count > MAX_ENTRIES || size > 4 * 1024 * 1024) throw new Error('Central directory exceeds the inspection limit.');
    if (offset + size !== blob.size - tail.byteLength + i) throw new Error('Unexpected archive layout; ordinary ZIP files only.');
    return count;
  }
  throw new Error('No valid ZIP end record found.');
}

export async function inspectZip(blob: Blob): Promise<NameRecord[]> {
  const count = await preflight(blob);
  const reader = new ZipReader(new BlobReader(blob));
  const results: NameRecord[] = [];
  try {
    for await (const entry of reader.getEntriesGenerator({ filenameEncoding:'windows-1256', filenameValidation:'tolerant' })) {
      if (results.length >= MAX_ENTRIES || entry.rawFilename.length > MAX_NAME_BYTES) throw new Error('Entry count or filename length exceeds the inspection limit.');
      const raw = entry.rawFilename;
      let utf8: string | null;
      try { utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw); } catch { utf8 = null; }
      const windows1256 = new TextDecoder('windows-1256').decode(raw);
      const utf8Flag = entry.bitFlag?.languageEncodingFlag === true || Boolean((entry.rawBitFlag ?? 0) & 0x800);
      const notes: string[] = [];
      if (utf8Flag && utf8 === null) notes.push('UTF-8 flag set, but bytes are invalid UTF-8');
      if (!utf8Flag && utf8 !== null && utf8 !== windows1256) notes.push('Both interpretations are possible; encoding unconfirmed');
      if (!utf8Flag && utf8 === null) notes.push('Invalid UTF-8; legacy encoding remains unconfirmed');
      if (entry.filename !== (utf8Flag ? utf8 : windows1256)) notes.push('Reported directory name differs from byte interpretation');
      if (entry.symlink) notes.push('Symbolic link metadata (target not read)');
      if ([utf8, windows1256].some(name => name !== null && (/^(?:[/\\]|[a-z]:)/i.test(name) || name.split(/[/\\]/).includes('..') || /[\x00-\x1f\x7f\u202A-\u202E\u2066-\u2069]/u.test(name)))) notes.push('Suspicious path or invisible control character; do not extract blindly');
      results.push({ id: results.length + 1, rawHex: Array.from(raw, b => b.toString(16).padStart(2,'0')).join(' '), utf8, windows1256, utf8Flag, reported: entry.filename, directory:entry.directory, notes });
    }
  } finally { await reader.close(); }
  if (results.length !== count) throw new Error('Central directory count differs from end record.');
  return results;
}

export function chosenName(row: NameRecord, encoding: Encoding): string | null {
  return row.utf8Flag || encoding === 'utf-8' ? row.utf8 : row.windows1256;
}

export function collisionGroups(rows: NameRecord[], encoding: Encoding): Map<number, number[]> {
  const names = new Map<string, number[]>();
  for (const row of rows) {
    const name=chosenName(row, encoding);
    if (name === null) continue;
    // Conservative NFC + case-fold-like lowercasing and separator mapping. Not an OS-specific extraction guarantee.
    const key=name.normalize('NFC').replaceAll('\\','/').replace(/\/$/,'').toLowerCase();
    const ids=names.get(key) ?? [];
    ids.push(row.id); names.set(key,ids);
  }
  return new Map([...names.values()].filter(ids => ids.length > 1).flatMap(ids => ids.map(id => [id, ids] as const)));
}
