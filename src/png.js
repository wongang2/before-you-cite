// 살아 있는 문장을 PNG 로 그린다. 메일 앱은 SVG 를 안 보여 주므로 liveSvg 와 같은 그림을 화소로 그린다.
// wasm 없이 미리 래스터한 글리프 아틀라스(scripts/build-glyphs.py)에서 글자를 옮겨 붙인다. 순수 함수만 둔다.
import { liveNotes, liveParts } from './live.js';

const W = 840;
const PAD = 40;
const LH = 74;
const SMALL_LH = 42;
const NAME_MAX = 200; // 그림이 끝없이 길어지지 않게 자른다
const BOX = 0x25a1;

const BG = [0xfb, 0xfa, 0xf7];
const INKS = [[0x17, 0x13, 0x0f], [0x6f, 0x67, 0x5d], [0xcf, 0x24, 0x17], [0x6a, 0x63, 0x5a]];
const INK = 0, OLD = 1, RED = 2, SMALL = 3;
const COLOR = { '': INK, old: OLD, new: RED };

// 색인 0 = 바탕, 1 + 색*15 + (농도-1) = 그 색의 농도 1..15
const PLTE = new Uint8Array([...BG, ...INKS.flatMap((ink) => Array.from({ length: 15 }, (_, i) => ink.map((v, k) => Math.round(BG[k] + ((v - BG[k]) * (i + 1)) / 15))).flat())]);

export function parseAtlas(buffer) {
  const bytes = ArrayBuffer.isView(buffer) ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength) : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 6 || view.getUint32(0) !== 0x42594347 || bytes[4] !== 1) throw new Error('bad glyph atlas');
  const faces = {};
  for (let f = 0; f < bytes[5]; f++) {
    const at = 6 + f * 8;
    const px = view.getUint16(at, true);
    faces[px] = { px, count: view.getUint16(at + 2, true), table: view.getUint32(at + 4, true) };
  }
  return { bytes, view, serif: faces[48], sans: faces[28] };
}

export const hasGlyph = (atlas, px, ch) => !!find(atlas, px === 48 ? atlas.serif : atlas.sans, ch.codePointAt(0));

/** 코드 순 표에서 이분 탐색. 없으면 null */
function find(atlas, face, code) {
  let lo = 0, hi = face.count - 1;
  const v = atlas.view;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const at = face.table + mid * 14;
    const c = v.getUint32(at, true);
    if (c === code) return { w: v.getUint8(at + 4), h: v.getUint8(at + 5), x: v.getInt8(at + 6), y: v.getInt8(at + 7), adv: v.getUint16(at + 8, true) / 16, data: v.getUint32(at + 10, true) };
    if (c < code) lo = mid + 1; else hi = mid - 1;
  }
  return null;
}

const glyph = (atlas, face, ch) => find(atlas, face, ch.codePointAt(0)) || find(atlas, face, BOX);
const measure = (atlas, face, text) => [...text].reduce((a, ch) => a + glyph(atlas, face, ch).adv, 0);

/** live.js 의 wrap 과 같은 규칙을 실제 전진 폭으로. 낱말 하나가 줄보다 길면 글자에서 나눈다 */
function wrapPx(atlas, face, parts, max) {
  const lines = [[]];
  let used = 0;
  const feed = () => { lines.push([]); used = 0; };
  const put = (text, cls) => {
    const line = lines[lines.length - 1];
    const last = line[line.length - 1];
    if (last && last[1] === cls) last[0] += text; else line.push([text, cls]);
    used += measure(atlas, face, text);
  };
  for (const [text, cls] of parts) {
    for (const word of text.split(/(?<= )/)) {
      const w = measure(atlas, face, word.trimEnd());
      if (used && used + w > max) feed();
      if (w <= max) { put(word, cls); continue; }
      for (const ch of word) {
        if (used && ch !== ' ' && used + glyph(atlas, face, ch).adv > max) feed();
        put(ch, cls);
      }
    }
  }
  for (const l of lines) if (l.length) l[l.length - 1][0] = l[l.length - 1][0].trimEnd();
  return lines;
}

function clean(value) {
  const chars = [...String(value ?? '').normalize('NFC').replace(/[\s\p{Cc}]+/gu, ' ')];
  return chars.length > NAME_MAX ? `${chars.slice(0, NAME_MAX).join('')}…` : chars.join('');
}

function fill(img, x0, y0, w, h, color) {
  const v = 1 + color * 15 + 14;
  for (let y = y0; y < y0 + h; y++) img.px.fill(v, y * img.stride + 1 + x0, y * img.stride + 1 + x0 + w);
}

function draw(img, atlas, face, text, x, base, color) {
  const first = 1 + color * 15;
  for (const ch of text) {
    const g = glyph(atlas, face, ch);
    const left = Math.round(x) + g.x;
    const top = base + g.y;
    let nib = g.data * 2;
    const next = () => { const b = atlas.bytes[nib >> 1]; return nib++ & 1 ? b & 15 : b >> 4; };
    for (let i = 0, n = g.w * g.h; i < n;) {
      const a = next();
      let run = a === 0 || a === 15 ? next() + 1 : 1;
      if (!a) { i += run; continue; }
      for (; run; run--, i++) {
        const cx = left + (i % g.w);
        const y = top + Math.floor(i / g.w);
        if (cx < 0 || cx >= W || y < 0 || y >= img.height) continue;
        const at = y * img.stride + 1 + cx;
        const cur = img.px[at];
        if (!cur || a > ((cur - 1) % 15) + 1) img.px[at] = first + a - 1;
      }
    }
    x += g.adv;
  }
  return x;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  view.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

async function encode(img) {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, W);
  view.setUint32(4, img.height);
  ihdr[8] = 8; // 비트 깊이
  ihdr[9] = 3; // 팔레트
  const zipped = new Response(new Blob([img.px]).stream().pipeThrough(new CompressionStream('deflate')));
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', PLTE), chunk('IDAT', new Uint8Array(await zipped.arrayBuffer())), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function livePng(s, atlas) {
  // 문구는 live.js 가 정본이다(liveSvg 와 같은 문장). 배치도 liveSvg 의 2배
  const parts = liveParts({ ...s, cat: clean(s.cat), name: clean(s.name), now: s.now ? clean(s.now) : s.now });
  const lines = wrapPx(atlas, atlas.serif, parts, W - 2 * PAD);
  const notes = liveNotes(s).flatMap((t) => wrapPx(atlas, atlas.sans, [[t, '']], W - 2 * PAD));
  const height = 40 + lines.length * LH + notes.length * SMALL_LH + 28;
  const stride = W + 1; // 줄마다 앞에 필터 바이트 0
  const img = { height, stride, px: new Uint8Array(stride * height) };

  fill(img, PAD, 0, W - 2 * PAD, 2, INK);
  fill(img, PAD, height - 2, W - 2 * PAD, 2, INK);
  lines.forEach((line, i) => {
    const base = 88 + i * LH;
    let x = PAD;
    for (const [text, cls] of line) {
      const end = draw(img, atlas, atlas.serif, text, x, base, COLOR[cls]);
      if (cls === 'old') {
        const w = Math.min(Math.round(measure(atlas, atlas.serif, text.trimEnd())), W - Math.round(x));
        fill(img, Math.round(x), base - 17, w, 4, RED);
      }
      x = end;
    }
  });
  notes.forEach((line, i) => draw(img, atlas, atlas.sans, line[0]?.[0] ?? '', PAD, height - 30 - (notes.length - 1 - i) * SMALL_LH, SMALL));
  return encode(img);
}
