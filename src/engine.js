// Cell shape of a monospace character: width / height. Keeps the portrait un-stretched.
export const CELL = 0.55;

export const SAMPLE = [
 'for (int i = 0; i < n; i++) {','const [state, setState] = useState(null);','def solve(grid, start, goal):',
 'return a.map(x => x * 2).filter(Boolean);','while (lo < hi) { int mid = (lo + hi) / 2;','import numpy as np',
 'df = df.dropna().reset_index(drop=True)','git commit -m "make it work"','if (!res.ok) throw new Error(res.status);',
 'std::sort(v.begin(), v.end());','<div className="portrait"></div>','function debounce(fn, ms) {',
 'let best = Math.max(best, dp[i][j]);','export default function App() {','print(f"{name} wrote {lines} lines")',
].map(t => ({ text: t, repo: 'demo', path: 'sample.txt', lang: 'Sample' }));

// A stand-in "photo" (head and shoulders) so the homepage looks good before any upload.
export function demoPortrait() {
  const c = document.createElement('canvas'); c.width = 300; c.height = 360;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 300, 360);
  const blob = (cx, cy, rx, ry, v) => { x.save(); x.translate(cx, cy); x.scale(rx, ry);
    const g = x.createRadialGradient(-.25, -.3, .05, 0, 0, 1);
    g.addColorStop(0, `rgb(${v},${v},${v})`); g.addColorStop(1, `rgb(${v * .25},${v * .25},${v * .25})`);
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); };
  blob(150, 330, 130, 100, 150); blob(150, 150, 70, 90, 255);
  x.fillStyle = '#000'; [[122, 135], [178, 135]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a, b, 10, 6, 0, 0, 7); x.fill(); });
  x.fillRect(135, 195, 30, 5); return c;
}

// Step 1: shrink the image to one pixel per character cell, then read its brightness.
export function sampleBrightness(img, cols, { brightness, contrast }) {
  const w = cols, h = Math.max(1, Math.round(cols * (img.height / img.width) * CELL));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    out[i] = Math.min(1, Math.max(0, (l - 0.5) * contrast + 0.5 + brightness));
  }
  return { w, h, out };
}

// Step 2: pour real code lines into the grid, row by row, in order. Lines repeat when we run out.
// Each cell remembers which line (and repo/file) it came from, for the hover info.
export function layout({ w, h }, pool) {
  const cells = new Array(w * h); let li = 0;
  if (!pool.length) return cells.fill({ ch: ' ', src: null, seg: null });
  for (let r = 0; r < h; r++) {
    let c = 0;
    while (c < w) {
      const L = pool[li++ % pool.length], n = Math.min(L.text.length, w - c), seg = { row: r, c0: c, len: n, src: L };
      for (let k = 0; k < n; k++, c++) cells[r * w + c] = { ch: L.text[k], src: L, seg };
      for (let g = 0; g < 2 && c < w; g++, c++) cells[r * w + c] = { ch: ' ', src: L, seg: null };
    }
  }
  return cells;
}

// Step 3: brightness decides how strongly each code character is inked.
export function draw(canvas, { w, h, out }, cells, { fontSize, fg, bg }) {
  const cw = fontSize * 0.6, ch = cw / CELL, dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * cw * dpr; canvas.height = h * ch * dpr;
  canvas.style.aspectRatio = `${w * cw} / ${h * ch}`;
  const g = canvas.getContext('2d'); g.scale(dpr, dpr);
  g.fillStyle = bg; g.fillRect(0, 0, w * cw, h * ch);
  g.fillStyle = fg; g.textBaseline = 'middle';
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const i = r * w + c, b = out[i], cell = cells[i];
    if (b < 0.07 || cell.ch === ' ') continue;
    g.globalAlpha = 0.1 + 0.9 * b * b;
    g.font = `${b > 0.75 ? 700 : 400} ${fontSize}px ui-monospace, Menlo, Consolas, monospace`;
    g.fillText(cell.ch, c * cw, (r + 0.5) * ch);
  }
  g.globalAlpha = 1;
}
