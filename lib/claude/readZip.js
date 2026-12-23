/*
 * Reads single files out of a ZIP, with what the browser has built in.
 * Only the parts that are asked for are unpacked, because an export
 * can be hundreds of megabytes.
 */
const END = 0x06054b50;
const ENTRY = 0x02014b50;
const END_SIZE = 22;
const MAX_COMMENT = 0xffff;

const damaged = () => new Error("This ZIP file is damaged or incomplete.");

const viewOf = async (blob) => new DataView(await blob.arrayBuffer());

export async function isZip(file) {
  const start = await viewOf(file.slice(0, 4));

  return start.byteLength === 4 && start.getUint32(0) === 0x504b0304;
}

// Returns [{ name, readText }] for the files in the ZIP.
export async function readZip(file) {
  const tailStart = Math.max(0, file.size - END_SIZE - MAX_COMMENT);
  const tail = await viewOf(file.slice(tailStart));

  let end = tail.byteLength - END_SIZE;
  while (end >= 0 && tail.getUint32(end, true) !== END) end -= 1;
  if (end < 0) throw damaged();

  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);

  const list = await viewOf(file.slice(start, start + size));
  const entries = [];
  let at = 0;

  for (let index = 0; index < count; index += 1) {
    if (at + 46 > list.byteLength || list.getUint32(at, true) !== ENTRY) {
      throw damaged();
    }

    const nameLength = list.getUint16(at + 28, true);
    const name = new TextDecoder().decode(
      new Uint8Array(list.buffer, at + 46, nameLength)
    );

    const method = list.getUint16(at + 10, true);
    const packedSize = list.getUint32(at + 20, true);
    const offset = list.getUint32(at + 42, true);

    entries.push({
      name,
      readText: () => readEntry(file, { method, packedSize, offset }),
    });

    at +=
      46 +
      nameLength +
      list.getUint16(at + 30, true) +
      list.getUint16(at + 32, true);
  }

  return entries;
}

async function readEntry(file, { method, packedSize, offset }) {
  const header = await viewOf(file.slice(offset, offset + 30));
  if (header.byteLength < 30) throw damaged();

  const start =
    offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);

  const packed = file.slice(start, start + packedSize);

  // 0: stored as it is, 8: deflate
  if (method === 0) return packed.text();
  if (method !== 8) throw damaged();

  try {
    return await new Response(
      packed.stream().pipeThrough(new DecompressionStream("deflate-raw"))
    ).text();
  } catch {
    throw damaged();
  }
}
