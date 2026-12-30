/* Offline, dependency-free ZIP STORE writer. JPEGs are already compressed. */
(() => {
  'use strict';

  const direct = typeof window.showSaveFilePicker === 'function';
  const CHUNK = 2 * 1024 * 1024;
  // Leave ZIP64 sentinels unused, including the 0xffff entry count.
  const MAX_BYTES = 0xfffffffe, MAX_FILES = 0xfffe;
  const END_BYTES = 22;
  const table = new Uint32Array(256);
  for (let i = 0; i < table.length; ++i) {
    let c = i;
    for (let k = 0; k < 8; ++k) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
    table[i] = c;
  }

  function save(blob, name) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = name;
    link.hidden = true;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      // Some browsers start reading the URL asynchronously after the click.
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    }
  }

  function entryBytes({ blob, name }) {
    if (typeof name !== 'string' || !/^[\x20-\x7e]+$/.test(name) ||
        /[\\/:*?"<>|]|[. ]$/.test(name) || name.length > 0xffff) {
      throw new Error('压缩包内的图片文件名无效，请使用不含路径的英文文件名。');
    }
    if (!blob || typeof blob.slice !== 'function' || !Number.isSafeInteger(blob.size) || blob.size < 0) {
      throw new Error('找不到待导出的图片数据。');
    }
    // ASCII filenames occur once in each of the local and central headers.
    const bytes = 30 + 46 + 2 * name.length + blob.size;
    if (bytes > MAX_BYTES - END_BYTES) throw new Error('单张图片超过 ZIP32 容量，请单独下载。');
    return bytes;
  }

  function plan(entries, maxBytes = 180 * 1024 * 1024) {
    if (!(maxBytes > 0)) throw new RangeError('分包大小必须大于零。');
    const limit = Math.min(maxBytes, MAX_BYTES);
    const groups = [];
    let group = [], bytes = END_BYTES;
    for (const entry of entries) {
      const next = entryBytes(entry);
      // A single image over the soft limit gets its own independent archive.
      if (group.length && (group.length === MAX_FILES || bytes + next > limit)) {
        groups.push(group);
        group = [];
        bytes = END_BYTES;
      }
      group.push(entry);
      bytes += next;
    }
    if (group.length) groups.push(group);
    return groups;
  }

  function headers(name, size, crc, offset) {
    const local = new Uint8Array(30 + name.length);
    const h = new DataView(local.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(12, 33, true); // DOS minimum date, no inferred photo timestamp.
    h.setUint32(14, crc, true);
    h.setUint32(18, size, true);
    h.setUint32(22, size, true);
    h.setUint16(26, name.length, true);
    for (let i = 0; i < name.length; ++i) local[30 + i] = name.charCodeAt(i);

    const central = new Uint8Array(46 + name.length);
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    central.set(local.subarray(4, 30), 6);
    c.setUint32(42, offset, true);
    central.set(local.subarray(30), 46);
    return { local, central };
  }

  function endRecord(count, size, offset) {
    const end = new DataView(new ArrayBuffer(END_BYTES));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, count, true);
    end.setUint16(10, count, true);
    end.setUint32(12, size, true);
    end.setUint32(16, offset, true);
    return end.buffer;
  }

  function check(signal) {
    if (signal && signal.aborted) throw new DOMException('导出已取消', 'AbortError');
  }

  // Returns a ZIP Blob for an explicit download, or null after a direct save.
  async function zip(entries, options = {}) {
    const { name = 'PicSalvage.zip', signal, onProgress } = options;
    check(signal);
    const names = new Set();
    let archiveSize = END_BYTES, total = 0;
    const files = entries.map(({ blob, name }) => {
      archiveSize += entryBytes({ blob, name });
      if (archiveSize > MAX_BYTES || names.size >= MAX_FILES) {
        throw new Error('此批图片超过 ZIP32 容量，请分包下载。');
      }
      const key = name.toLowerCase();
      if (names.has(key)) throw new Error('压缩包内出现重名图片，请检查文件名。');
      names.add(key);
      total += blob.size;
      return { blob, name };
    });
    let writer, done = 0, offset = 0, centralSize = 0;
    const parts = [], directory = [];
    const report = bytes => {
      if (onProgress) onProgress(bytes, total);
      check(signal);
    };
    try {
      if (options.direct && direct) {
        // Invoke from the click event, before any asynchronous reads.
        const handle = await window.showSaveFilePicker({
          suggestedName: name,
          types: [{ description: 'ZIP 压缩包', accept: { 'application/zip': ['.zip'] } }]
        });
        check(signal);
        writer = await handle.createWritable();
        check(signal);
      }
      report(0);
      let lastYield = Date.now();
      for (const { blob, name: filename } of files) {
        let crc = 0xffffffff, block;
        for (let p = 0; p < blob.size; p += CHUNK) {
          const end = Math.min(p + CHUNK, blob.size);
          block = new Uint8Array(await blob.slice(p, end).arrayBuffer());
          check(signal);
          if (block.length !== end - p) throw new Error('读取图片不完整，请重新选择缓存文件。');
          for (let i = 0; i < block.length; ++i) {
            crc = table[(crc ^ block[i]) & 255] ^ (crc >>> 8);
          }
          if (end < blob.size) report(done + end);
          if (Date.now() - lastYield > 40) {
            await new Promise(resolve => setTimeout(resolve, 0));
            check(signal);
            lastYield = Date.now();
          }
        }
        const { local, central } = headers(filename, blob.size, crc ^ 0xffffffff, offset);
        // Write known CRCs in local headers for compatibility with ZIP readers
        // that cannot stream uncompressed entries with data descriptors.
        if (writer) {
          await writer.write(local);
          check(signal);
          for (let p = 0; p < blob.size; p += CHUNK) {
            const end = Math.min(p + CHUNK, blob.size);
            await writer.write(end === blob.size ? block : blob.slice(p, end));
            check(signal);
          }
        } else {
          parts.push(local, blob); // Reuse slices instead of copying every pixel stream.
        }
        offset += local.length + blob.size;
        directory.push(central);
        centralSize += central.length;
        done += blob.size;
        report(done);
      }
      directory.push(endRecord(files.length, centralSize, offset));
      const tail = new Blob(directory);
      if (writer) {
        for (let p = 0; p < tail.size; p += CHUNK) {
          await writer.write(tail.slice(p, p + CHUNK));
          check(signal);
        }
        await writer.close();
        return null;
      }
      parts.push(tail);
      return new Blob(parts, { type: 'application/zip' });
    } catch (error) {
      if (writer) {
        try { await writer.abort(); } catch { /* Keep the original write error. */ }
      }
      throw error;
    }
  }

  window.PicExport = { save, zip, plan, direct };
})();
