// AIFF/AIFC (unkomprimiert) nach Float32: Chromium kann das Format nicht, DJs benutzen es oft. EPL-2.0, Link-Suite.
export function parseAiff(buf: ArrayBuffer): { sr: number; ch: Float32Array[] } | null {
  const v = new DataView(buf), id = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 54 || id(0) !== "FORM" || (id(8) !== "AIFF" && id(8) !== "AIFC")) return null;
  let n = 0, bits = 0, sr = 0, frames = 0, little = false, data = -1, size = 0;
  for (let o = 12; o + 8 <= buf.byteLength;) {
    const k = id(o), len = v.getUint32(o + 4), p = o + 8;
    if (k === "COMM" && p + 18 <= buf.byteLength) {
      n = v.getUint16(p); frames = v.getUint32(p + 2); bits = v.getUint16(p + 6);
      sr = Math.round((v.getUint32(p + 10) * 2 ** 32 + v.getUint32(p + 14)) * 2 ** ((v.getUint16(p + 8) & 0x7fff) - 16383 - 63));
      if (id(8) === "AIFC" && len >= 22) { const c = id(p + 18); if (c === "sowt") little = true; else if (c !== "NONE" && c !== "twos") return null; }
    }
    if (k === "SSND") { data = p + 8 + v.getUint32(p); size = len - 8; }
    o = p + len + (len & 1);
  }
  const by = bits / 8;
  if (data < 0 || n < 1 || n > 2 || ![2, 3].includes(by) || sr < 8000 || sr > 192000) return null;
  frames = Math.min(frames, Math.floor(Math.min(size, buf.byteLength - data) / (by * n)));
  const ch = Array.from({ length: n }, () => new Float32Array(frames));
  for (let i = 0, o = data; i < frames; i++) for (let c = 0; c < n; c++, o += by)
    ch[c]![i] = by === 2 ? v.getInt16(o, little) / 32768
      : (little ? (v.getInt8(o + 2) << 16) | v.getUint16(o, true) : (v.getInt8(o) << 16) | v.getUint16(o + 1)) / 8388608;
  return { sr, ch };
}
