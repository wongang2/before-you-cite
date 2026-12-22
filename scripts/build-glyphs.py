#!/usr/bin/env python3
"""public/glyphs/atlas.bin 을 만든다(src/png.js 가 읽는 글리프 아틀라스). Pillow 필요.

글꼴: 나눔명조 ExtraBold(문장, 48px), 나눔고딕(작은 글씨, 28px). 둘 다 SIL OFL 1.1.
글꼴 파일은 저장소에 넣지 않는다. 다른 위치면 --serif, --sans 로 준다.
(github.com/google/fonts 의 ofl/nanummyeongjo, ofl/nanumgothic)

형식(little endian): 'BYCG' u8 버전 u8 얼굴수
  얼굴 머리: u16 px, u16 글자수, u32 표 위치
  표(코드 순, 14바이트): u32 코드, u8 w, u8 h, i8 x, i8 y(기준선부터), u16 전진폭(1/16px), u32 알파 위치
  알파: 4비트 니블 흐름(상위 니블 먼저), 글리프마다 바이트에서 시작. 값 0 과 15 는 다음 니블 n 을 붙여
  n+1 화소 연속을 뜻하고, 1..14 는 화소 하나다.
"""
import argparse, glob, os, re, struct
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYMBOLS = '「」『』·,.()&%→←↑↓…‘’“”–—―~×÷±°•※○●□■△▲▽▼◇◆☆★♥♡₩€£¥©®™℃〈〉《》【】ㆍ・：！？（）％＆＋－／'
ASCII = ''.join(map(chr, range(32, 127)))


def ksx1001():
    out = []
    for hi in range(0xB0, 0xC9):
        for lo in range(0xA1, 0xFF):
            out.append(bytes([hi, lo]).decode('euc-kr'))
    assert len(out) == 2350
    return ''.join(out)


def fixed_text():
    """작은 글씨의 고정 문구가 사는 소스에서 ASCII 밖 글자를 모은다."""
    chars = set()
    for name in ('live.js', 'format.js', 'judge.js'):
        with open(os.path.join(ROOT, 'src', name), encoding='utf-8') as f:
            chars.update(c for c in f.read() if '가' <= c <= '힣')
    return ''.join(sorted(chars))


def find_font(filename):
    hits = glob.glob(os.path.expanduser('~/Library/Fonts/**/' + filename), recursive=True)
    hits += glob.glob('/Library/Fonts/**/' + filename, recursive=True)
    hits += glob.glob('/tmp/' + filename)
    if not hits:
        raise SystemExit(f'글꼴 없음: {filename} (--serif/--sans 로 지정)')
    return hits[0]


def pack(alpha):
    nib, i = [], 0
    while i < len(alpha):
        v, n = alpha[i], 1
        if v in (0, 15):
            while n < 16 and i + n < len(alpha) and alpha[i + n] == v:
                n += 1
            nib += [v, n - 1]
        else:
            nib.append(v)
        i += n
    nib += [0] * (len(nib) & 1)
    return bytes(nib[k] << 4 | nib[k + 1] for k in range(0, len(nib), 2))


def face(path, px, chars):
    font = ImageFont.truetype(path, px)
    # 글꼴에 없는 글자는 .notdef 로 그려진다. 사설 영역 글자의 그림과 같으면 없는 것으로 본다
    shape = lambda c: (font.getlength(c), font.getbbox(c), bytes(font.getmask(c)))
    notdef = shape('\U0010fffd')
    records, skipped = [], []
    for ch in sorted(set(chars)):
        if ch != ' ' and shape(ch) == notdef:
            skipped.append(ch)
            continue
        adv = round(font.getlength(ch) * 16)
        x0, y0, x1, y1 = font.getbbox(ch, anchor='ls')
        w, h, data = max(0, x1 - x0), max(0, y1 - y0), b''
        if w and h:
            img = Image.new('L', (w, h), 0)
            ImageDraw.Draw(img).text((-x0, -y0), ch, font=font, fill=255, anchor='ls')
            box = img.getbbox()
            if box:
                img = img.crop(box)
                x0, y0 = x0 + box[0], y0 + box[1]
                w, h = img.size
                data = pack([(v * 15 + 127) // 255 for v in img.tobytes()])
            else:
                w = h = 0
        else:
            w = h = 0
        records.append((ord(ch), w, h, x0 if w else 0, y0 if h else 0, adv, data))
    return records, skipped


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--serif')
    ap.add_argument('--sans')
    ap.add_argument('--out', default=os.path.join(ROOT, 'public', 'glyphs', 'atlas.bin'))
    args = ap.parse_args()
    faces = [
        (48, args.serif or find_font('NanumMyeongjoExtraBold.ttf'), ASCII + SYMBOLS + ksx1001()),
        (28, args.sans or find_font('NanumGothic.ttf'), ASCII + SYMBOLS + fixed_text()),
    ]
    built = []
    for px, path, chars in faces:
        records, skipped = face(path, px, chars)
        print(f'{px}px {os.path.basename(path)}: {len(records)}자, 글꼴에 없음 {len(skipped)}: {"".join(skipped)}')
        built.append((px, records))
    head = bytearray(b'BYCG' + bytes([1, len(built)]))
    table_at = len(head) + 8 * len(built)
    data_at = table_at + 14 * sum(len(r) for _, r in built)
    tables, blob = bytearray(), bytearray()
    for px, records in built:
        head += struct.pack('<HHI', px, len(records), table_at + len(tables))
        for code, w, h, x, y, adv, data in records:
            tables += struct.pack('<IBBbbHI', code, w, h, x, y, adv, data_at + len(blob))
            blob += data
    with open(args.out, 'wb') as f:
        f.write(head + tables + blob)
    print(args.out, len(head) + len(tables) + len(blob), 'bytes')


if __name__ == '__main__':
    main()
