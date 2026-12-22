// 화면 점검: 폭마다 이 함수를 브라우저에서 돌려 가로 넘침, 누르는 곳 크기, 작은 글자, 글자 대비를 잰다. 결과는 docs/mobile-check.md
// 쓰는 법: 개발자 도구 콘솔에 붙여 넣고 checkScreen() 을 부르거나, 자동화 도구의 evaluate 에 넣는다.
function checkScreen() {
  const seen = (e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1; };
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bg = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length === 3 || c[3] > 0) return c; } return [255, 255, 255]; };
  const texts = [...document.querySelectorAll('body *')].filter((e) => seen(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) && !e.closest('.vh, script, style'));
  const name = (e) => `${e.tagName.toLowerCase()}${e.className ? `.${String(e.className).split(' ')[0]}` : ''}`;
  // 문장 속 링크는 줄 높이를 따르므로 따로 놓인 단추와 링크만 잰다
  const taps = [...document.querySelectorAll('button, select, input, textarea, .act, nav a, .struck a, .runs li > a:first-child, .ones a')].filter(seen);
  const small = taps.filter((e) => e.getBoundingClientRect().height < 38 || e.getBoundingClientRect().width < 24);
  const contrast = texts.map((e) => { const s = getComputedStyle(e); const a = lum(rgb(s.color)); const b = lum(bg(e)); return [(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), name(e)]; }).sort((x, y) => x[0] - y[0]);
  // 목록 줄·카드 밖으로 삐져나와 옆 줄과 겹치는 글자
  const spill = texts.filter((e) => { const box = e.parentElement && e.parentElement.closest('li, .letter, .strip, button, .act'); if (!box || box === e) return false; const a = e.getBoundingClientRect(); const b = box.getBoundingClientRect(); return a.bottom > b.bottom + 3 || a.right > b.right + 3 || a.left < b.left - 14; });
  return {
    spill: [...new Set(spill.map(name))],
    overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    minFont: Math.min(...texts.map((e) => parseFloat(getComputedStyle(e).fontSize))),
    taps: taps.length,
    under44: taps.filter((e) => e.getBoundingClientRect().height < 43.5).length,
    small: [...new Set(small.map(name))],
    lowContrast: [...new Set(contrast.filter((x) => x[0] < 4.5).map((x) => `${x[1]} ${x[0].toFixed(1)}`))],
  };
}
if (typeof module !== 'undefined') module.exports = { checkScreen };
