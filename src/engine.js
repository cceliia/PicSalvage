// PicSalvage dedicated Worker. Only slices of the supplied files are read.
// Positions in the parsers are relative to the current window, ends exclusive.
"use strict";
const PAGE = 4 * 1024 * 1024, MAX_IMAGE = 64 * 1024 * 1024, MAX_ITEMS = 50000;
const SHORT = Symbol("more bytes needed"), BAD = Symbol("invalid structure");
const requireBytes = (b, end) => { if (end > b.length) throw SHORT; };
const check = ok => { if (!ok) throw BAD; };
const be16 = (b, p) => b[p] * 256 + b[p+1];
const le16 = (b, p) => b[p] + b[p+1] * 256;
const le24 = (b, p) => le16(b, p) + b[p+2] * 65536;
const le32 = (b, p) => le24(b, p) + b[p+3] * 16777216;
const be32 = (b, p) => be16(b, p) * 65536 + be16(b, p+2);
function is(b, p, text) {
  for (let i = 0; i < text.length; i++) if (b[p+i] !== text.charCodeAt(i)) return false;
  return true;
}

// MPF offsets refer to the beginning of the TIFF header in APP2.
function mpIndex(b, t, end) {
  if (t + 8 > end) return;
  const little = is(b, t, "II*\0");
  if (!little && !is(b, t, "MM\0*")) return;
  const u16 = little ? le16 : be16, u32 = little ? le32 : be32;
  let pos = t + u32(b, t+4);
  if (pos < t+8 || pos+2 > end) return;
  const n = u16(b, pos);
  pos += 2;
  if (pos + 12*n > end) return;
  let two = false, entry = 0;
  for (let i=0; i<n; i++, pos+=12) {
    const tag = u16(b, pos), type = u16(b, pos+2), count = u32(b, pos+4), value = u32(b, pos+8);
    if (tag === 0xb001 && type === 4 && count === 1 && value === 2) two = true;
    if (tag === 0xb002 && type === 7 && count === 32) entry = t + value;
  }
  if (two && entry >= t+8 && entry+32 <= end && u32(b, entry+8) === 0) {
    return {size: u32(b, entry+4), secondSize: u32(b, entry+20), second: t + u32(b, entry+24)};
  }
}

// Inspect only IFD0 in this APP1 segment. An EXIF thumbnail can have a
// different orientation, and broken metadata must not invalidate the JPEG.
function exifOrientation(b, t, end) {
  if (t+8 > end) return 0;
  const little = is(b, t, "II*\0");
  if (!little && !is(b, t, "MM\0*")) return 0;
  const u16 = little ? le16 : be16, u32 = little ? le32 : be32;
  let p = t + u32(b, t+4);
  if (p < t+8 || p+2 > end) return 0;
  const count = u16(b, p);
  p += 2;
  if (p+12*count > end) return 0;
  for (let i=0; i<count; i++, p+=12) {
    if (u16(b,p) === 0x112 && u16(b,p+2) === 3 && u32(b,p+4) === 1) {
      const value = u16(b,p+8);
      return value >= 1 && value <= 8 ? value : 0;
    }
  }
  return 0;
}

const xmpID = "http://ns.adobe.com/xap/1.0/\0", utf8 = new TextDecoder();
function jpegFrame(b, start) {
  let p = start + 2, width = 0, height = 0, orientation = 0, scanned = false, xmp = "", mp;
  check(is(b, start, "\xff\xd8"));
  for (;;) {
    requireBytes(b, p+2);
    check(b[p++] === 255);
    const tag = b[p];
    if (tag === 255) continue; // marker fill byte
    p++;
    if (tag === 0xd9) {
      check(width && height && scanned);
      if (orientation >= 5) [width, height] = [height, width];
      return {width, height, end: p, xmp, mp};
    }
    check(tag > 1 && (tag < 0xd0 || tag > 0xd8));
    requireBytes(b, p+2);
    const size = be16(b, p), a = p + 2;
    check(size >= 2);
    p += size;
    requireBytes(b, p);
    if (tag >= 0xc0 && tag <= 0xcf && tag !== 0xc4 && tag !== 0xc8 && tag !== 0xcc) {
      check(!width && size >= 11 && size === 8 + 3*b[a+5]);
      width = be16(b, a+3);
      height = be16(b, a+1);
    } else if (tag === 0xe1 && !orientation && p-a >= 6 && is(b, a, "Exif\0\0")) {
      orientation = exifOrientation(b, a+6, p);
    } else if (tag === 0xe1 && p-a >= xmpID.length && is(b, a, xmpID)) {
      xmp = utf8.decode(b.subarray(a+xmpID.length, p));
    } else if (tag === 0xe2 && p-a >= 4 && is(b, a, "MPF\0")) {
      mp = mpIndex(b, a+4, p);
    } else if (tag === 0xda) {
      check(width && height && size >= 8 && size === 6 + 2*b[a]);
      const scan = p;
      for (;;) {
        p = b.indexOf(255, p);
        if (p < 0 || p+1 >= b.length) throw SHORT;
        const next = b[p+1];
        if (next === 0 || (next >= 0xd0 && next <= 0xd7)) p += 2;
        else if (next === 255) p++;
        else break;
      }
      check(p > scan);
      scanned = true; // Can be followed by tables and another progressive scan.
    }
  }
}

function jpeg(b, start, available) {
  const {width, height, end, xmp, mp} = jpegFrame(b, start);
  const item = {width, height, end, format: "JPEG", hdr: false};
  // Never join arbitrary adjacent JPEGs. Keep the original pair byte for byte
  // when the primary's XMP, both MP entries and the second XMP agree.
  if (!xmp.includes("hdrgm:") && !xmp.includes("GainMap")) return item;
  item.unpaired = true;
  if (!mp || mp.size !== end-start || mp.second !== end || !mp.secondSize ||
      !/Item:Semantic\s*=\s*["']Primary["']/.test(xmp)) return item;
  const tags = (xmp.match(/<[^<>]+>/g) || []).filter(s => /Item:Semantic\s*=\s*["']GainMap["']/.test(s));
  const length = tags.length === 1 && /Item:Length\s*=\s*["']([0-9]{1,10})["']/.exec(tags[0]);
  if (!length || +length[1] !== mp.secondSize || end + mp.secondSize > available ||
      mp.size + mp.secondSize > MAX_IMAGE) return item;
  requireBytes(b, end + mp.secondSize);
  try {
    const aux = jpegFrame(b.subarray(0, end+mp.secondSize), end);
    if (aux.end === end + mp.secondSize && aux.xmp.includes("hdrgm:")) {
      item.hdr = true;
      item.unpaired = false;
      item.end = aux.end;
    }
  } catch (e) {
    if (e !== SHORT && e !== BAD) throw e;
  }
  return item;
}

const crcTable = Uint32Array.from({length: 256}, (_, v) => {
  for (let i = 0; i < 8; i++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0);
  return v;
});
function crc32(b, a, end) {
  let c = 0xffffffff;
  for (let i=a; i<end; i++) c = (c >>> 8) ^ crcTable[(c ^ b[i]) & 255];
  return (c ^ 0xffffffff) >>> 0;
}
function png(b, start) {
  let p = start+8, width = 0, height = 0, imageData = false;
  for (;;) {
    requireBytes(b, p+12);
    const n = be32(b, p), data = p+8, end = data+n;
    check(n <= 0x7fffffff);
    if (!width) {
      check(is(b, p+4, "IHDR") && n === 13);
      requireBytes(b, end+4);
      width = be32(b, data);
      height = be32(b, data+4);
      check(width && height && !b[data+10] && !b[data+11] && b[data+12] <= 1);
    } else {
      check(!is(b, p+4, "IHDR"));
    }
    requireBytes(b, end+4);
    check(crc32(b, p+4, end) === be32(b, end));
    if (is(b, p+4, "IDAT") && n) imageData = true;
    if (is(b, p+4, "IEND")) {
      check(n === 0 && imageData);
      return {width, height, end: end+4, format: "PNG", hdr: false};
    }
    p = end+4;
  }
}

function gif(b, start) {
  requireBytes(b, start+13);
  const width = le16(b, start+6), height = le16(b, start+8);
  check(width && height);
  const palette = flags => (flags & 128) ? (6 << (flags & 7)) : 0;
  let p = start + 13 + palette(b[start+10]), image = false;
  for (;;) {
    requireBytes(b, p+1);
    const tag = b[p++];
    if (tag === 0x3b) {
      check(image);
      return {width, height, end: p, format: "GIF", hdr: false};
    }
    if (tag === 0x2c) {
      requireBytes(b, p+9);
      const w = le16(b, p+4), h = le16(b, p+6);
      check(w && h && le16(b,p)+w <= width && le16(b,p+2)+h <= height);
      p += 9 + palette(b[p+8]);
      requireBytes(b, p+2);
      check(b[p] >= 2 && b[p] <= 8 && b[p+1] > 0);
      p++;
      image = true;
    } else {
      check(tag === 0x21);
      p++; // extension label
    }
    for (;;) {
      requireBytes(b, p+1);
      const n = b[p++];
      if (!n) break;
      p += n;
    }
  }
}

function webpFrame(b, p, end) {
  let width, height;
  for (; p+8 <= end;) {
    const n = le32(b, p+4), a = p+8, next = a+n+(n & 1);
    check(next <= end);
    if (is(b, p, "VP8 ")) {
      check(!width && n >= 10 && !(b[a] & 1) && is(b, a+3, "\x9d\x01\x2a"));
      width = le16(b, a+6) & 0x3fff;
      height = le16(b, a+8) & 0x3fff;
    } else if (is(b, p, "VP8L")) {
      check(!width && n >= 5 && b[a] === 47 && !(b[a+4] & 0xe0));
      const info = le32(b, a+1);
      width = 1 + (info & 0x3fff);
      height = 1 + ((info >>> 14) & 0x3fff);
    }
    p = next;
  }
  check(p === end && width && height);
  return {width, height};
}
function webp(b, start) {
  const end = start+8+le32(b, start+4);
  let p = start+12;
  check(end >= p+14);
  requireBytes(b, end);
  let width, height;
  if (is(b,p,"VP8X")) {
    check(end >= p+18 && le32(b,p+4) === 10);
    width = le24(b,p+12)+1;
    height = le24(b,p+15)+1;
    const animated = b[p+8] & 2;
    p += 18;
    if (animated) {
      let frames = 0, anim = false;
      while (p+8 <= end) {
        const a = p+8, n = le32(b,p+4), next = a+n+(n & 1);
        check(next <= end);
        if (is(b,p,"ANIM")) anim = n === 6;
        if (is(b,p,"ANMF")) {
          check(anim && n >= 16);
          const frame = webpFrame(b, a+16, a+n);
          check(frame.width === 1+le24(b,a+6) && frame.height === 1+le24(b,a+9) &&
                2*le24(b,a)+frame.width <= width && 2*le24(b,a+3)+frame.height <= height);
          frames++;
        }
        p = next;
      }
      check(p === end && frames);
    } else {
      const frame = webpFrame(b, p, end);
      check(frame.width === width && frame.height === height);
    }
  } else {
    check(is(b,p,"VP8 ") || is(b,p,"VP8L"));
    ({width, height} = webpFrame(b, p, end));
  }
  return {width, height, end, format: "WebP", hdr: false};
}

function signature(b, p) {
  switch (b[p]) {
    case 255: if (b[p+1] === 216 && b[p+2] === 255) return jpeg; break;
    case 137: if (is(b,p,"\x89PNG\r\n\x1a\n")) return png; break;
    case 82: if (is(b,p,"RIFF") && is(b,p+8,"WEBP")) return webp; break;
    case 71: if (is(b,p,"GIF89a") || is(b,p,"GIF87a")) return gif; break;
  }
}

async function read(file, a, z) {
  const data = new Uint8Array(await file.slice(a, z).arrayBuffer());
  if (data.length !== z-a) throw new Error("short read");
  return data;
}
function makeDeduper(files) {
  const seen = new Map();
  const subtle = self.crypto && self.crypto.subtle;
  return async (bytes, fileIndex, start) => {
    if (subtle) {
      const digest = new Uint8Array(await subtle.digest("SHA-256", bytes));
      const hash = Array.from(digest, x => x.toString(16).padStart(2, "0")).join("");
      const duplicate = seen.has(hash);
      seen.set(hash, true);
      return {hash, duplicate};
    }
    // In browsers without Web Crypto, CRC is only a lookup key. Verify equal
    // candidates directly against the first file before marking duplicates.
    const key = "bytes-" + bytes.length + "-" + crc32(bytes, 0, bytes.length).toString(16);
    const bucket = seen.get(key) || [];
    candidates: for (const old of bucket) {
      for (let i = 0; i < bytes.length; i += PAGE) {
        const part = await read(files[old.fileIndex], old.start+i, old.start+Math.min(bytes.length, i+PAGE));
        for (let j=0; j<part.length; j++) if (part[j] !== bytes[i+j]) continue candidates;
      }
      return {hash: old.hash, duplicate: true};
    }
    const hash = key + "-" + bucket.length;
    bucket.push({fileIndex, start, hash});
    seen.set(key, bucket);
    return {hash, duplicate: false};
  };
}

async function scan(files) {
  if (!Array.isArray(files) || !files.length || files.some(f => !f || !Number.isSafeInteger(f.size) || f.size < 0 || typeof f.slice !== "function")) {
    self.postMessage({type: "error", message: "请先选择本地缓存文件。"});
    return;
  }
  const total = files.reduce((sum, file) => sum+file.size, 0);
  if (!total || !Number.isSafeInteger(total)) {
    self.postMessage({type: "error", message: total ? "文件总量过大，请分批扫描。" : "所选文件为空，请选择有内容的文件。"});
    return;
  }
  const dedupe = makeDeduper(files), warnings = [];
  let batch = [], complete = 0, skipped = 0, found = 0, large = 0, unmatched = 0, failed = 0;
  let last = -Infinity, fileIndex = 0;
  function flush() {
    if (batch.length) self.postMessage({type: "batch", items: batch});
    batch = [];
  }
  function progress(position, force = false) {
    const now = performance.now();
    if (!force && now-last < 100) return;
    last = now;
    flush();
    self.postMessage({type: "progress", loaded: complete+position, total, found, fileIndex});
  }
  for (const file of files) {
    let base = 0, b = new Uint8Array(0), p = 0;
    // Carry a split signature (at most 11 bytes) or an unfinished image into
    // the next window. A large image grows its own window geometrically.
    async function extend() {
      const keep = b.length-p, oldEnd = base+b.length;
      base += p;
      const size = Math.min(file.size-base, MAX_IMAGE, Math.max(PAGE, keep*2));
      const tail = await read(file, oldEnd, base+size);
      if (keep) {
        const next = new Uint8Array(size);
        next.set(b.subarray(p));
        next.set(tail, keep);
        b = next;
      } else b = tail;
      p = 0;
    }
    progress(0);
    try {
      while (base+p < file.size) {
        if (b.length-p < 12 && base+b.length < file.size) await extend();
        const lastStart = base+b.length === file.size ? b.length-1 : b.length-12;
        let parse;
        while (p <= lastStart && !(parse = signature(b,p))) p++;
        progress(base+p);
        if (!parse) continue;
        let item;
        try {
          item = parse(b,p,file.size-base);
        } catch (e) {
          if (e === SHORT && base+b.length < file.size && b.length-p < MAX_IMAGE) {
            await extend();
            continue;
          }
          if (e !== SHORT && e !== BAD) throw e;
          if (e === SHORT && b.length-p >= MAX_IMAGE) large++;
          skipped++;
          p++; // a damaged record must not hide the next intact image
          continue;
        }
        if (item.width * item.height > 100000000) {
          large++;
          skipped++;
          p = item.end;
          continue;
        }
        if (item.unpaired) unmatched++;
        delete item.unpaired;
        const start = base+p;
        const identity = await dedupe(b.subarray(p,item.end), fileIndex, start);
        batch.push({...item, fileIndex, start, end:base+item.end, ...identity});
        p = item.end;
        found++;
        if (batch.length >= 64 || found === 1) flush();
        if (found === MAX_ITEMS) break;
      }
    } catch (e) {
      failed++;
    }
    progress(base+p, fileIndex===files.length-1||found===MAX_ITEMS);
    if (found === MAX_ITEMS) {
      warnings.push("已达到单次 50,000 张上限，后续内容未扫描。请分批处理。");
      break;
    }
    complete += file.size;
    fileIndex++;
  }
  flush();
  if (failed && !found) {
    self.postMessage({type: "error", message: "未能完整读取文件，请确认本地副本可读且未被移动，再重新选择。"});
    return;
  }
  if (failed) warnings.push(failed+" 个文件未能完整读取，请重新选择本地副本。");
  if (large) warnings.push(large+" 个候选超出单图 64 MiB 或 1 亿像素的限制，已跳过。");
  if (unmatched) warnings.push(unmatched+" 个 JPEG 含未配对的 HDR 标记，已按独立图像保留。");
  self.postMessage({type: "done", skipped, warnings});
}

self.onmessage = event => scan(event.data && event.data.files).catch(() => {
  self.postMessage({type: "error", message: "扫描中断。请尝试分批选择较小的本地文件。"});
});
