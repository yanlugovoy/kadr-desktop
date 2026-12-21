'use strict';

// ZIP без повторного сжатия. В заголовки попадают только имена экспортируемых картинок.
export const ZipWriter = (() => {
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return value;
  });

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function header(size) {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    return {
      bytes,
      short: (offset, value) => view.setUint16(offset, value, true),
      long: (offset, value) => view.setUint32(offset, value, true),
    };
  }

  function fileHeaders(offset, size, nameLength, checksum) {
    const local = header(30);
    const central = header(46);
    local.long(0, 0x04034b50);
    central.long(0, 0x02014b50);
    central.short(4, 20);
    central.long(42, offset);

    // Общие поля смещены на два байта в центральном каталоге.
    for (const [record, shift] of [
      [local, 0],
      [central, 2],
    ]) {
      record.short(4 + shift, 20);
      record.short(12 + shift, 33); // 01.01.1980, без даты исходного видео
      record.long(14 + shift, checksum);
      record.long(18 + shift, size);
      record.long(22 + shift, size);
      record.short(26 + shift, nameLength);
    }
    return [local.bytes, central.bytes];
  }

  async function create(files, signal) {
    const data = [];
    const directory = [];
    let offset = 0;
    let directorySize = 0;

    for (const { name, blob } of files) {
      signal.throwIfAborted();
      const fileName = new TextEncoder().encode(name);
      const checksum = crc32(new Uint8Array(await blob.arrayBuffer()));
      const [local, central] = fileHeaders(offset, blob.size, fileName.length, checksum);
      data.push(local, fileName, blob);
      directory.push(central, fileName);
      offset += local.length + fileName.length + blob.size;
      directorySize += central.length + fileName.length;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    signal.throwIfAborted();
    const footer = header(22);
    footer.long(0, 0x06054b50);
    footer.short(8, files.length);
    footer.short(10, files.length);
    footer.long(12, directorySize);
    footer.long(16, offset);
    return new Blob([...data, ...directory, footer.bytes], { type: 'application/zip' });
  }

  return { create };
})();
