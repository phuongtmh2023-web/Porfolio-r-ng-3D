import {createSurface} from '../engine3d/surface'
/**
 * PROCEDURAL ARCHIVE MATERIALS
 * Parchment, leather, wax / metal cover art and canvas page typesetting.
 * HONEST NOTE: textures are generated procedurally (fbm noise, fibres, stains,
 * edge wear). They are NOT scans of real parchment/leather.
 */
import type { Archive, ArchivePage } from "../content/archives";
import { WORLDS } from "../data";

export type PageKind = "toc" | "content" | "colophon" | "blank" | "endpaper";
export interface PageSpec {
  id: string;
  kind: PageKind;
  page?: ArchivePage;
  folio?: number;
  index?: number; // index into archive.pages
}

export const FONT_DISPLAY = "'EB Garamond',Georgia,serif";
export const FONT_BODY = "'EB Garamond',Georgia,serif";
export const INK = "#2b1a0e";
export const INK_SOFT = "#5a4430";
export const PLACEHOLDER = "#8a4a22";

/** margins as fraction of page width/height */
export const MARGIN = { top: 0.085, bottom: 0.1, outer: 0.095, inner: 0.125 };

// ---------- deterministic noise ----------
const hash = (x: number, y: number, s: number) => {
  let h = x * 374761393 + y * 668265263 + s * 982451653;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};
const vn = (x: number, y: number, s: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number, s: number, o = 4) => {
  let v = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < o; i++) { v += a * vn(x * f, y * f, s + i * 13); n += a; a *= 0.5; f *= 2.1; }
  return v / n;
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const cv = (w: number, h: number) => {
  const c = createSurface();
  c.width = Math.max(2, Math.floor(w));
  c.height = Math.max(2, Math.floor(h));
  c.getContext("2d", { willReadFrequently: true }); // CPU-backed: these are read back for normal maps and uploaded once
  return c;
};

/* ─────────────────────── PARCHMENT ─────────────────────── */
export function makeParchment(w: number, h: number, paper: [number, number, number], burn = false, seed = 1): HTMLCanvasElement {
  const c = cv(w, h);
  const g = c.getContext("2d")!;
  const img = g.createImageData(c.width, c.height);
  const d = img.data;
  const W = c.width, H = c.height;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const big = fbm((x / W) * 3.5, (y / H) * 4.5, seed, 4);
      const mid = fbm((x / W) * 14, (y / H) * 18, seed + 7, 3);
      const fine = hash(x, y, seed);
      let k = 0.9 + (big - 0.5) * 0.22 + (mid - 0.5) * 0.09 + (fine - 0.5) * 0.045;
      // edge wear / foxing darkening
      const ex = Math.min(x, W - 1 - x) / W, ey = Math.min(y, H - 1 - y) / H;
      const e = Math.min(ex, ey * (H / W));
      const edge = Math.max(0, 1 - e / 0.075);
      k -= edge * edge * (0.12 + big * 0.12);
      let r = paper[0] * k, gg = paper[1] * k * 0.985, b = paper[2] * k * 0.93;
      if (burn) {
        const bn = e + (fbm((x / W) * 22, (y / H) * 28, seed + 3, 3) - 0.5) * 0.05;
        if (bn < 0.018) { const t = Math.max(0, 1 - bn / 0.018); r = r * (1 - t) + 34 * t; gg = gg * (1 - t) + 20 * t; b = b * (1 - t) + 12 * t; }
        else if (bn < 0.05) { const t = 1 - (bn - 0.018) / 0.032; r *= 1 - 0.3 * t; gg *= 1 - 0.42 * t; b *= 1 - 0.55 * t; }
      }
      const i = (y * W + x) * 4;
      d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // fibres
  g.lineWidth = 0.6;
  for (let i = 0; i < Math.floor((W * H) / 900); i++) {
    const x = Math.random() * W, y = Math.random() * H, a = Math.random() * 6.28, l = rnd(5, 18);
    g.strokeStyle = Math.random() < 0.5 ? "rgba(90,60,30,0.07)" : "rgba(255,250,235,0.08)";
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + rnd(-3, 3), y + Math.sin(a) * l * 0.5 + rnd(-3, 3), x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // localized stains (kept away from text column centre)
  for (let i = 0; i < 4; i++) {
    const side = Math.random() < 0.5 ? 0.1 : 0.9;
    const x = W * (side + rnd(-0.06, 0.06)), y = H * rnd(0.08, 0.92), r = rnd(0.05, 0.11) * W;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(120,80,40,0.10)");
    gr.addColorStop(0.7, "rgba(120,80,40,0.05)");
    gr.addColorStop(1, "rgba(120,80,40,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // a fold crease
  g.strokeStyle = "rgba(70,45,20,0.07)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(W * 0.5, 0);
  g.lineTo(W * 0.5 + rnd(-3, 3), H);
  g.stroke();
  return c;
}

/* ─────────────────────── LEATHER ─────────────────────── */
export function makeLeather(w: number, h: number, base: [number, number, number], seed = 3): HTMLCanvasElement {
  const c = cv(w, h);
  const g = c.getContext("2d")!;
  const img = g.createImageData(c.width, c.height);
  const d = img.data;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const pebble = Math.abs(vn(x / 7, y / 7, seed) - 0.5) * 2; // cell-ish ridges
      const grain = fbm(x / 22, y / 22, seed + 5, 3);
      const fine = hash(x, y, seed + 9);
      let k = 0.78 + pebble * 0.2 + (grain - 0.5) * 0.45 + (fine - 0.5) * 0.08;
      const ex = Math.min(x, c.width - 1 - x) / c.width, ey = Math.min(y, c.height - 1 - y) / c.height;
      const wear = Math.max(0, 1 - Math.min(ex, ey * (c.height / c.width)) / 0.03);
      k += wear * 0.35 * (0.5 + grain); // rubbed edges get lighter
      const i = (y * c.width + x) * 4;
      d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // scratches + creases
  g.lineWidth = 0.7;
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(255,235,200,${rnd(0.03, 0.09)})`;
    const x = Math.random() * c.width, y = Math.random() * c.height, l = rnd(10, 60), a = rnd(-0.4, 0.4);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c;
}

/* ─────────────────────── COVER ART ─────────────────────── */
function foil(g: CanvasRenderingContext2D, metal: string, x0: number, y0: number, x1: number, y1: number) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, shade(metal, 1.35));
  gr.addColorStop(0.45, metal);
  gr.addColorStop(1, shade(metal, 0.62));
  return gr;
}
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function emboss(g: CanvasRenderingContext2D, draw: () => void) {
  g.save(); g.translate(1.4, 1.8); g.globalAlpha = 0.55; g.strokeStyle = "#000"; g.fillStyle = "#000"; draw(); g.restore();
  draw();
}

// Transparent foil for the actual animated front board. Keep the board,
// raised motif, corner mounts and sewing as separate physical surfaces.
export function coverLettering(arch:Archive,canvas?:HTMLCanvasElement){
 const c=canvas??cv(1152,216)
 const g=c.getContext('2d')!
 g.clearRect(0,0,c.width,c.height)
 const title=arch.title.trim().normalize('NFC')
 const metal=arch.cover.metal
 const font=arch.worldIdx===4?'italic 600 ':'600 '
 g.save()
 g.textAlign='center'
 g.textBaseline='alphabetic'
 g.font=font+'120px '+FONT_DISPLAY
 const size=Math.min(130,Math.floor(120*1090/Math.max(g.measureText(title).width,1)))
 g.font=font+size+'px '+FONT_DISPLAY
 const m=g.measureText(title),y=108+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5
 const metalInk=g.createLinearGradient(0,y-size,0,y+size*.23)
 metalInk.addColorStop(0,shade(metal,1.25))
 metalInk.addColorStop(.40,'#fff0be')
 metalInk.addColorStop(.77,shade(metal,1.23))
 metalInk.addColorStop(1,'#e1ae70')
 g.shadowColor='rgba(13,4,2,.95)';g.shadowBlur=4;g.shadowOffsetY=3
 g.fillStyle=metalInk;g.fillText(title,576,y)
 g.restore()
 return c
}

export function makeCover(w: number, h: number, arch: Archive): HTMLCanvasElement {
  const c = makeLeather(w, h, arch.cover.leather, arch.worldIdx + 2);
  const g = c.getContext("2d")!;
  const m = arch.cover.metal;
  const W = c.width, H = c.height;
  // spine shading on the hinge side
  const sp = g.createLinearGradient(0, 0, W * 0.1, 0);
  sp.addColorStop(0, "rgba(0,0,0,0.55)"); sp.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = sp; g.fillRect(0, 0, W * 0.1, H);
  // stitched border + gilt frame
  g.setLineDash([W * 0.012, W * 0.01]);
  g.strokeStyle = "rgba(230,205,160,0.38)"; g.lineWidth = 1.4;
  g.strokeRect(W * 0.07, H * 0.045, W * 0.86, H * 0.91);
  g.setLineDash([]);
  g.lineWidth = Math.max(2, W * 0.006);
  g.strokeStyle = foil(g, m, 0, 0, W, H);
  g.strokeRect(W * 0.095, H * 0.07, W * 0.81, H * 0.86);
  g.lineWidth = 1.2;
  g.strokeRect(W * 0.11, H * 0.085, W * 0.78, H * 0.83);
  // corner fittings
  for (const [cx, cy, sx, sy] of [[0.095, 0.07, 1, 1], [0.905, 0.07, -1, 1], [0.095, 0.93, 1, -1], [0.905, 0.93, -1, -1]] as const) {
    emboss(g, () => {
      g.beginPath(); g.moveTo(cx * W, cy * H + sy * H * 0.075); g.lineTo(cx * W, cy * H); g.lineTo(cx * W + sx * W * 0.1, cy * H);
      g.lineWidth = W * 0.012; g.strokeStyle = foil(g, m, 0, 0, W, H); g.stroke();
      g.beginPath(); g.arc(cx * W + sx * W * 0.03, cy * H + sy * H * 0.022, W * 0.009, 0, 6.28); g.fillStyle = foil(g, m, 0, 0, W, H); g.fill();
    });
  }
  // motif
  const cx = W / 2, cy = H * 0.4, R = W * 0.23;
  const fg = foil(g, m, cx - R, cy - R, cx + R, cy + R);
  g.lineCap = "round";
  const motif = arch.cover.motif;
  emboss(g, () => {
    g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = W * 0.007;
    if (motif === "compass") {
      for (const r of [R, R * 0.82, R * 0.3]) { g.beginPath(); g.arc(cx, cy, r, 0, 6.28); g.stroke(); }
      for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.28, l = i % 6 === 0 ? 0.13 : 0.06; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82); g.lineTo(cx + Math.cos(a) * R * (0.82 - l), cy + Math.sin(a) * R * (0.82 - l)); g.stroke(); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 - 1.5708, L = i % 2 === 0 ? R * 0.78 : R * 0.45, wd = i % 2 === 0 ? 0.13 : 0.08; g.beginPath(); g.moveTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); g.lineTo(cx + Math.cos(a + wd * 3) * R * 0.1, cy + Math.sin(a + wd * 3) * R * 0.1); g.lineTo(cx, cy); g.lineTo(cx + Math.cos(a - wd * 3) * R * 0.1, cy + Math.sin(a - wd * 3) * R * 0.1); g.closePath(); g.fill(); }
    } else if (motif === "vine") {
      g.beginPath(); g.arc(cx, cy, R, 0, 6.28); g.stroke();
      for (let k = 0; k < 3; k++) {
        const a0 = (k / 3) * 6.28;
        g.beginPath();
        for (let t = 0; t <= 1; t += 0.02) { const a = a0 + t * 5.2, r = R * (0.12 + 0.78 * (1 - t) ** 0.8); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; t === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
        g.stroke();
        for (let t = 0.15; t < 0.95; t += 0.17) { const a = a0 + t * 5.2, r = R * (0.12 + 0.78 * (1 - t) ** 0.8); g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + 1.2); g.beginPath(); g.ellipse(R * 0.06, 0, R * 0.09, R * 0.035, 0, 0, 6.28); g.fill(); g.restore(); }
      }
      g.beginPath(); g.arc(cx, cy, R * 0.07, 0, 6.28); g.fill();
    } else if (motif === "crest") {
      g.beginPath(); g.moveTo(cx - R * 0.62, cy - R * 0.5); g.lineTo(cx + R * 0.62, cy - R * 0.5); g.lineTo(cx + R * 0.62, cy + R * 0.15); g.quadraticCurveTo(cx + R * 0.55, cy + R * 0.75, cx, cy + R * 0.98); g.quadraticCurveTo(cx - R * 0.55, cy + R * 0.75, cx - R * 0.62, cy + R * 0.15); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(cx - R * 0.48, cy - R * 0.36); g.lineTo(cx + R * 0.48, cy - R * 0.36); g.lineTo(cx + R * 0.48, cy + R * 0.12); g.quadraticCurveTo(cx + R * 0.42, cy + R * 0.58, cx, cy + R * 0.78); g.quadraticCurveTo(cx - R * 0.42, cy + R * 0.58, cx - R * 0.48, cy + R * 0.12); g.closePath(); g.stroke();
      // crown
      g.beginPath(); g.moveTo(cx - R * 0.4, cy - R * 0.58); g.lineTo(cx - R * 0.4, cy - R * 0.9); g.lineTo(cx - R * 0.2, cy - R * 0.72); g.lineTo(cx, cy - R * 1.02); g.lineTo(cx + R * 0.2, cy - R * 0.72); g.lineTo(cx + R * 0.4, cy - R * 0.9); g.lineTo(cx + R * 0.4, cy - R * 0.58); g.closePath(); g.fill();
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(cx + sx * R * 0.7, cy - R * 0.3); g.bezierCurveTo(cx + sx * R * 1.15, cy - R * 0.2, cx + sx * R * 1.1, cy + R * 0.5, cx + sx * R * 0.7, cy + R * 0.55); g.stroke(); }
      g.beginPath(); g.arc(cx, cy, R * 0.11, 0, 6.28); g.fill();
    } else if (motif === "forge") {
      g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + 0.3927; const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
      g.beginPath(); g.arc(cx, cy, R * 0.62, 0, 6.28); g.stroke();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78, R * 0.035, 0, 6.28); g.fill(); }
      g.beginPath(); g.arc(cx, cy - R * 0.08, R * 0.14, 0, 6.28); g.fill();
      g.beginPath(); g.moveTo(cx - R * 0.07, cy); g.lineTo(cx - R * 0.12, cy + R * 0.34); g.lineTo(cx + R * 0.12, cy + R * 0.34); g.lineTo(cx + R * 0.07, cy); g.fill();
    } else {
      for (const [rx, ry, rot] of [[R, R * 0.35, 0.4], [R, R * 0.35, -0.4], [R * 0.9, R * 0.9, 0]] as const) { g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, 6.28); g.stroke(); }
      g.beginPath(); g.arc(cx + R * 0.05, cy, R * 0.34, 0.9, 5.4); g.arc(cx + R * 0.2, cy - R * 0.06, R * 0.28, 5.1, 1.2, true); g.fill();
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = R * (0.5 + (i % 4) * 0.18); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.9; g.beginPath(); g.arc(x, y, R * 0.022, 0, 6.28); g.fill(); }
    }
  });
  // titles
  const world = WORLDS[arch.worldIdx];
  g.textAlign = "center";
  emboss(g, () => {
    g.fillStyle = foil(g, m, 0, H * 0.7, 0, H * 0.85);
    g.font = `${Math.floor(W * 0.07)}px ${world.font}`;
    const words = arch.title.toUpperCase().split(" ");
    const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [words.join(" ")];
    lines.forEach((ln, i) => g.fillText(ln, cx, H * 0.725 + i * W * 0.085, W * 0.74));
    g.font = `${Math.floor(W * 0.04)}px ${FONT_DISPLAY}`;
    (g as any).letterSpacing = `${W * 0.012}px`;
    g.fillText(arch.subtitle.toUpperCase(), cx, H * (words.length > 2 ? 0.725 + 0.27 * 0.55 : 0.8), W * 0.7);
    (g as any).letterSpacing = "0px";
  });
  // darken for depth
  const vg = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.85);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.38)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}

export function makeEndpaper(w: number, h: number, arch: Archive): HTMLCanvasElement {
  const c = makeParchment(w, h, [arch.cover.paper[0] * 0.93, arch.cover.paper[1] * 0.9, arch.cover.paper[2] * 0.86], arch.cover.burn, 91);
  const g = c.getContext("2d")!;
  g.globalAlpha = 0.07;
  g.strokeStyle = shade(arch.cover.metal, 0.5);
  for (let i = 0; i < 14; i++) { g.beginPath(); for (let x = 0; x <= c.width; x += 6) { const y = c.height * (i / 14) + Math.sin(x * 0.03 + i) * 12 + fbm(x / 60, i, 3) * 30; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
  return c;
}

