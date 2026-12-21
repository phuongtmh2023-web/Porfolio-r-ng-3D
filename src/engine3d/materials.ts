import {createSurface} from '../engine3d/surface'
/**
 * V18 · PROCEDURAL PBR MATERIAL LAB
 * ------------------------------------------------------------------
 * Every surface in the 3-D chest and manuscript gets a real PBR set:
 *   base colour + tangent-space normal map + roughness map (green channel).
 * All maps are generated from tileable (periodic) noise at load time — zero
 * downloads, zero paid assets.
 *
 * HONEST NOTE: these are procedurally authored textures, NOT photogrammetry
 * scans from Poly Haven / AmbientCG. They are structured like real material
 * (plank joints, grain direction, pores, end-grain rings, hammered iron,
 * pebbled leather grain, parchment fibres) but they are not scans.
 */
import * as THREE from "three";

/* ───────────── periodic noise ───────────── */
const hash2 = (x: number, y: number, s: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const pnoise = (x: number, y: number, px: number, py: number, s: number) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
  const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = hash2(x0, y0, s), b = hash2(x1, y0, s), c = hash2(x0, y1, s), d = hash2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const pfbm = (u: number, v: number, fx: number, fy: number, s: number, oct = 4) => {
  let sum = 0, amp = 0.5, n = 0, px = fx, py = fy;
  for (let i = 0; i < oct; i++) {
    sum += amp * pnoise(u * px, v * py, px, py, s + i * 17);
    n += amp; amp *= 0.5; px *= 2; py *= 2;
  }
  return sum / n;
};
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export type RGB = [number, number, number];
export interface PBR { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }

/** Sobel-free central-difference normal map (tileable) */
export function normalFromHeight(h: Float32Array, w: number, hh: number, strength: number, wrap = true): HTMLCanvasElement {
  const c = createSurface(); c.width = w; c.height = hh;
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, hh);
  const d = img.data;
  const at = (x: number, y: number) => {
    if (wrap) { x = (x + w) % w; y = (y + hh) % hh; } else { x = clamp(x, 0, w - 1); y = clamp(y, 0, hh - 1); }
    return h[y * w + x];
  };
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255;
      d[i + 1] = (dy / l * 0.5 + 0.5) * 255; // canvas y is down → flip for GL convention
      d[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function roughCanvas(r: Float32Array, w: number, h: number): HTMLCanvasElement {
  const c = createSurface(); c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const v = clamp(r[i]) * 255; img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c;
}

const tex = (c: HTMLCanvasElement, srgb: boolean, repeat = true) => {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
};
export const pbr = (albedo: HTMLCanvasElement, normal: HTMLCanvasElement, rough: HTMLCanvasElement, repeat = true): PBR => ({
  map: tex(albedo, true, repeat), normalMap: tex(normal, false, repeat), roughnessMap: tex(rough, false, repeat),
});

/** scratch writer: draws a thin line into height + colour arrays */
function scratch(h: Float32Array, col: Float32Array | null, w: number, hh: number, x0: number, y0: number, dx: number, dy: number, len: number, depth: number, light: number, seed: () => number) {
  for (let i = 0; i < len; i++) {
    const x = Math.round(x0 + dx * i + (seed() - 0.5) * 0.6), y = Math.round(y0 + dy * i + (seed() - 0.5) * 0.6);
    const xx = ((x % w) + w) % w, yy = ((y % hh) + hh) % hh;
    const k = yy * w + xx;
    h[k] -= depth;
    if (col) { col[k * 3] += light; col[k * 3 + 1] += light; col[k * 3 + 2] += light; }
  }
}
const rng = (seed: number) => { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };

/* ───────────────────────── WOOD ───────────────────────── */
export interface WoodOpts {
  size?: number; dark: RGB; light: RGB; seed: number;
  weather?: number;   // 0 (clean interior) … 1 (sea-worn exterior): salt, stains, dryness
  dust?: number;      // grey dust in crevices
  end?: boolean;      // end-grain: concentric growth rings
  worn?: number;      // rubbed areas (lighter, smoother)
  grainFreq?: number; // streak density
}
export function makeWood(o: WoodOpts): PBR {
  const S = o.size ?? 512;
  const weather = o.weather ?? 0.5, dust = o.dust ?? 0.2, worn = o.worn ?? 0.2;
  const R = rng(o.seed + 3);
  const h = new Float32Array(S * S), rough = new Float32Array(S * S), col = new Float32Array(S * S * 3);
  const gf = o.grainFreq ?? 120;
  const kx = R() * 0.4 + 0.2, ky = 0.3 + R() * 0.4; // knot position
  const cx = 0.3 + R() * 0.4, cy = 0.4 + R() * 0.4; // end-grain centre
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const k = y * S + x;
      let ring: number, streak: number;
      if (o.end) {
        const dx = (u - cx) * 1, dy = (v - cy) * 1;
        const warp = pfbm(u, v, 3, 3, o.seed + 1, 3) * 0.12;
        const r = Math.hypot(dx, dy) + warp;
        ring = 0.5 + 0.5 * Math.sin(r * 90);
        streak = pfbm(u, v, 30, 30, o.seed + 9, 3);
      } else {
        const warp = pfbm(u, v, 2, 3, o.seed + 1, 3);
        // growth rings: bands running along u (grain direction)
        let phase = (v * 9 + warp * 3.2);
        // a knot bends the rings around it
        const kd = Math.hypot((u - kx) * 1.6, (v - ky) * 6);
        phase += Math.exp(-kd * kd * 18) * 2.4;
        ring = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
        streak = pfbm(u, v, 5, gf, o.seed + 5, 3);
      }
      const fibre = pfbm(u, v, o.end ? 90 : 10, o.end ? 90 : 260, o.seed + 21, 2);
      const pore = pnoise(u * (o.end ? 160 : 40), v * (o.end ? 160 : 420), o.end ? 160 : 40, o.end ? 160 : 420, o.seed + 31);
      const poreMask = sstep(0.8, 0.93, pore);
      const tone = clamp(0.25 + ring * 0.38 + streak * 0.5 - poreMask * 0.35 + (fibre - 0.5) * 0.25);
      let r = mix(o.dark[0], o.light[0], tone), g = mix(o.dark[1], o.light[1], tone), b = mix(o.dark[2], o.light[2], tone);
      // large-scale colour drift + water stains
      const drift = pfbm(u, v, 3, 3, o.seed + 41, 3);
      const stain = sstep(0.55, 0.72, pfbm(u, v, 4, 4, o.seed + 51, 4)) * weather;
      const cm = 0.86 + (drift - 0.5) * 0.38 - stain * 0.34;
      r *= cm; g *= cm * 0.99; b *= cm * 0.96;
      // salt bloom (pale crust in the low pores) on weathered wood
      const salt = sstep(0.62, 0.8, pfbm(u, v, 14, 14, o.seed + 61, 3)) * weather * (0.4 + poreMask);
      r = mix(r, 168, salt * 0.38); g = mix(g, 166, salt * 0.38); b = mix(b, 150, salt * 0.38);
      // dust in grooves
      const grooveDust = dust * sstep(0.35, 0.05, ring * 0.5 + streak * 0.5) * 0.35;
      r = mix(r, 120, grooveDust); g = mix(g, 112, grooveDust); b = mix(b, 98, grooveDust);
      col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = b;
      h[k] = ring * 0.35 + streak * 0.28 + fibre * 0.12 - poreMask * 0.7 - salt * 0.1;
      if(o.seed===32||o.seed===36){
        const sea=o.seed===32,fall=sea?1:.45
        const pv=v+.01*Math.sin(2*Math.PI*(u+.44*Math.sin(2*Math.PI*v)))
        const grain=pfbm(u,pv+1,34,265,o.seed+91,3)
        const pits=pfbm(u,pv+1,193,193,o.seed+42,3)
        const bleach=sstep(.59,.79,.35*pits+.38*grain+.27*drift)*fall
        const tone=.72+.4*grain+.51*(pits-.5)-.125*stain
        col[3*k]=r*tone+69*bleach
        col[3*k+1]=g*tone+67*bleach
        col[3*k+2]=b*tone+58*bleach
        h[k]=h[k]*.71+grain*.28+pits*.21-bleach*.27
      }
      const wearM = sstep(0.55, 0.75, pfbm(u, v, 5, 5, o.seed + 71, 3)) * worn;
      rough[k] = clamp(0.62 + weather * 0.2 - wearM * 0.28 + (fibre - 0.5) * 0.18 + poreMask * 0.2 + salt * 0.15);
      if (wearM > 0.05) { col[k * 3] *= 1 + wearM * 0.16; col[k * 3 + 1] *= 1 + wearM * 0.16; col[k * 3 + 2] *= 1 + wearM * 0.14; }
    }
  }
  // tool marks, scratches and hairline cracks
  const nScr = Math.round(40 + weather * 90);
  for (let i = 0; i < nScr; i++) {
    const a = o.end ? R() * 6.28 : (R() - 0.5) * 0.5 + (R() < 0.15 ? 1.4 : 0);
    scratch(h, col, S, S, R() * S, R() * S, Math.cos(a), Math.sin(a), 20 + R() * 120, 0.5 + R() * 0.6, 6 + R() * 12, R);
  }
  for (let i = 0; i < 5 + weather * 10; i++) { // cracks along the grain
    let x = R() * S, y = R() * S;
    const len = 40 + R() * 160;
    for (let j = 0; j < len; j++) {
      x += 1; y += (R() - 0.5) * 0.9;
      const xx = ((Math.round(x) % S) + S) % S, yy = ((Math.round(y) % S) + S) % S, k = yy * S + xx;
      h[k] -= 1.2; col[k * 3] *= 0.45; col[k * 3 + 1] *= 0.42; col[k * 3 + 2] *= 0.4; rough[k] = 0.95;
    }
  }
  const albedo = createSurface(); albedo.width = S; albedo.height = S;
  const g = albedo.getContext("2d")!;
  const img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { img.data[i * 4] = clamp(col[i * 3], 0, 255); img.data[i * 4 + 1] = clamp(col[i * 3 + 1], 0, 255); img.data[i * 4 + 2] = clamp(col[i * 3 + 2], 0, 255); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  return pbr(albedo, normalFromHeight(h, S, S, 2.4), roughCanvas(rough, S, S));
}

/* ───────────────────────── METAL ───────────────────────── */
export type MetalKind = "iron" | "brass" | "bronze" | "silver" | "steel";
const METALS: Record<MetalKind, { a: RGB; b: RGB; patina: RGB; rough: number }> = {
  iron: { a: [30, 29, 28], b: [78, 72, 66], patina: [92, 56, 30], rough: 0.5 },
  steel: { a: [70, 70, 70], b: [150, 148, 142], patina: [90, 70, 50], rough: 0.4 },
  brass: { a: [128, 92, 40], b: [214, 170, 88], patina: [60, 100, 80], rough: 0.38 },
  bronze: { a: [86, 60, 34], b: [166, 118, 62], patina: [60, 110, 88], rough: 0.45 },
  silver: { a: [118, 120, 124], b: [214, 216, 220], patina: [60, 58, 64], rough: 0.32 },
};
export function makeMetal(kind: MetalKind, seed = 1, size = 512, tint?: RGB, antique=false): PBR {
  const M = METALS[kind], S = size, R = rng(seed + 11);
  const h = new Float32Array(S * S), rough = new Float32Array(S * S);
  const albedo = createSurface(); albedo.width = S; albedo.height = S;
  const g = albedo.getContext("2d")!;
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S, k = y * S + x;
      const big = pfbm(u, v, 4, 4, seed, 4);
      const hammer = pfbm(u, v, 22, 22, seed + 3, 2);
      const fine = hash2(x, y, seed);
      const wear = sstep(0.5, 0.78, pfbm(u, v, 6, 6, seed + 7, 4)); // rubbed bright
      const pat = sstep(0.55, 0.75, pfbm(u, v, 7, 7, seed + 13, 4)) * (1 - wear * 0.8); // oxidation / patina
      let t = clamp(0.22 + big * 0.35 + wear * 0.4 + (fine - 0.5) * 0.06);
      let r = mix(M.a[0], M.b[0], t), gg = mix(M.a[1], M.b[1], t), b = mix(M.a[2], M.b[2], t);
      if (tint) { r = mix(r, tint[0], 0.3); gg = mix(gg, tint[1], 0.3); b = mix(b, tint[2], 0.3); }
      r = mix(r, M.patina[0], pat * 0.65); gg = mix(gg, M.patina[1], pat * 0.65); b = mix(b, M.patina[2], pat * 0.65);
      const i = k * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
      h[k] = hammer * 0.9 + fine * 0.05 + pat * 0.35;
      if(antique){
        const scale=pfbm(u,v,64,64,seed+25,3), pit=sstep(.59,.86,scale*.66+fine*.34)
        const wash=.87+.45*(scale-.5)+.4*(fine-.5)-.53*pit+.15*wear
        const ox=sstep(.54,.84,scale*.42+big*.35+hammer*.23)
        img.data[i]=r*wash+ox*17
        img.data[i+1]=gg*wash-ox*16
        img.data[i+2]=b*wash-ox*27
        h[k]=hammer*.47+fine*.121+scale*.26-.27*pit
      }
      // Hammer valleys retain dark oxide. Rubbed crests catch a tighter
      // highlight. Bake the same relief into all three maps once per alloy.
      const pit=sstep(.52,.86,.58*(1-hammer)+.42*fine)*(.3+.7*pat)*(1-wear)
      const polish=sstep(.53,.81,hammer)*wear
      const value=1-.24*pit+.09*polish
      for(let c=0;c<3;c++)img.data[i+c]*=value
      h[k]-=.13*pit
      rough[k] = clamp(M.rough + pat * 0.3 + (1 - wear) * 0.12 + (fine - 0.5) * 0.08 - wear * 0.14+.16*pit-.07*polish);
    }
  }
  for (let i = 0; i < 120; i++) { // micro scratches
    const a = R() * 6.28;
    const x0 = R() * S, y0 = R() * S, l = antique?3+R()*22:10+R()*70;
    scratch(h, null, S, S, x0, y0, Math.cos(a), Math.sin(a), l, 0.4, 0, R);
    for (let j = 0; j < l; j++) { const xx = ((Math.round(x0 + Math.cos(a) * j) % S) + S) % S, yy = ((Math.round(y0 + Math.sin(a) * j) % S) + S) % S; rough[yy * S + xx] -= 0.12; const q = (yy * S + xx) * 4; img.data[q] = Math.min(255, img.data[q] + 26); img.data[q + 1] = Math.min(255, img.data[q + 1] + 24); img.data[q + 2] = Math.min(255, img.data[q + 2] + 22); }
  }
  g.putImageData(img, 0, 0);
  return pbr(albedo, normalFromHeight(h, S, S, 1.6), roughCanvas(rough, S, S));
}

/* ───────────────────────── LEATHER ───────────────────────── */
export function makeLeatherPBR(base: RGB, seed = 5, size = 512): PBR {
  const S = size, R = rng(seed);
  const h = new Float32Array(S * S), rough = new Float32Array(S * S);
  const albedo = createSurface(); albedo.width = S; albedo.height = S;
  const g = albedo.getContext("2d")!;
  const img = g.createImageData(S, S);
  const N = 46; // cell grid (tileable voronoi pebble grain)
  const pts: [number, number][] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) pts.push([i + 0.15 + R() * 0.7, j + 0.15 + R() * 0.7]);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = (x / S) * N, py = (y / S) * N;
      const ci = Math.floor(px), cj = Math.floor(py);
      let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = (ci + di + N) % N, jj = (cj + dj + N) % N;
        const p = pts[jj * N + ii];
        const ox = p[0] + (ci + di - ii), oy = p[1] + (cj + dj - jj);
        const d = Math.hypot(px - ox, py - oy);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      const edge = clamp((f2 - f1) * 2.6);              // crease network
      const u = x / S, v = y / S, k = y * S + x;
      const big = pfbm(u, v, 3, 3, seed + 2, 4);
      const wear = sstep(0.5, 0.8, pfbm(u, v, 5, 5, seed + 8, 4)); // hand-polished zones
      const tone = 0.62 + edge * 0.22 + (big - 0.5) * 0.5 + wear * 0.14;
      const i = k * 4;
      img.data[i] = base[0] * tone; img.data[i + 1] = base[1] * tone; img.data[i + 2] = base[2] * tone; img.data[i + 3] = 255;
      h[k] = edge * 0.9 + (big - 0.5) * 0.4 - wear * 0.2;
      rough[k] = clamp(0.62 - wear * 0.26 + (1 - edge) * 0.1 + (hash2(x, y, seed) - 0.5) * 0.06);
    }
  }
  g.putImageData(img, 0, 0);
  return pbr(albedo, normalFromHeight(h, S, S, 2.2), roughCanvas(rough, S, S));
}

/** PBR set for a one-off canvas (cover art, parchment page …): relief comes from luminance */
export function pbrFromCanvas(albedo: HTMLCanvasElement, opts: { relief: number; rough: number; roughVar?: number; seed?: number; blur?: number }): PBR {
  const w = albedo.width, hh = albedo.height;
  const g = albedo.getContext("2d")!;
  const px = g.getImageData(0, 0, w, hh).data;
  const h = new Float32Array(w * hh), r = new Float32Array(w * hh);
  for (let i = 0; i < w * hh; i++) {
    const l = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
    h[i] = l * 3 + hash2(i % w, (i / w) | 0, opts.seed ?? 1) * 0.12;
    r[i] = clamp(opts.rough + (opts.roughVar ?? 0.15) * (0.5 - l) + (hash2(i % w, (i / w) | 0, 7) - 0.5) * 0.06);
  }
  return pbr(albedo, normalFromHeight(h, w, hh, opts.relief, false), roughCanvas(r, w, hh), false);
}

/* ───────────────────────── PAGE EDGE (stack of paper) ───────────────────────── */
export function makePageEdge(paper: RGB, seed = 4, burn = false): PBR {
  const W = 512, H = 256;
  const h = new Float32Array(W * H), rough = new Float32Array(W * H);
  const albedo = createSurface(); albedo.width = W; albedo.height = H;
  const g = albedo.getContext("2d")!;
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    // each row = one sheet (alternating tone, random thin shadow gaps)
    const sheet = Math.floor(y / 2.2);
    const sheetTone = 0.82 + hash2(sheet, 3, seed) * 0.22;
    const gap = (y % 2.2) < 0.7 ? 0.62 : 1;
    for (let x = 0; x < W; x++) {
      const u = x / W, k = y * W + x;
      const aged = pfbm(u, y / H, 6, 4, seed + 2, 3);
      const fib = hash2(x, y, seed + 5);
      let t = sheetTone * gap * (0.82 + aged * 0.3 + (fib - 0.5) * 0.08);
      if (burn) t *= 0.6 + 0.4 * sstep(0.15, 0.6, pfbm(u, y / H, 8, 3, seed + 9, 3));
      const i = k * 4;
      img.data[i] = paper[0] * t * 0.96; img.data[i + 1] = paper[1] * t * 0.9; img.data[i + 2] = paper[2] * t * 0.8; img.data[i + 3] = 255;
      h[k] = gap * 0.9 + (fib - 0.5) * 0.15;
      rough[k] = 0.85;
    }
  }
  g.putImageData(img, 0, 0);
  return pbr(albedo, normalFromHeight(h, W, H, 2.0), roughCanvas(rough, W, H));
}

/** woven cloth / canvas sacking (chest padding) */
export function makeCloth(base: RGB, seed = 9, size = 256): PBR {
  const S = size;
  const h = new Float32Array(S * S), rough = new Float32Array(S * S);
  const albedo = createSurface(); albedo.width = S; albedo.height = S;
  const g = albedo.getContext("2d")!;
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x;
    const wx = 0.5 + 0.5 * Math.sin(x * 0.7 + Math.sin(y * 0.09 + seed) * 1.4), wy = 0.5 + 0.5 * Math.sin(y * 0.7 + Math.sin(x * 0.11) * 1.2);
    const weave = ((x >> 1) + (y >> 1)) & 1 ? wx : wy;
    const big = pfbm(x / S, y / S, 3, 3, seed, 4);
    const t = 0.7 + weave * 0.1 + (big - 0.5) * 0.5;
    const i = k * 4;
    img.data[i] = base[0] * t; img.data[i + 1] = base[1] * t; img.data[i + 2] = base[2] * t; img.data[i + 3] = 255;
    h[k] = weave * 0.5; rough[k] = 0.92;
  }
  g.putImageData(img, 0, 0);
  return pbr(albedo, normalFromHeight(h, S, S, 1.6), roughCanvas(rough, S, S));
}

/** disposable helper */
export function applyPBR(m: THREE.MeshStandardMaterial, p: PBR, normalScale = 1) {
  m.map = p.map; m.normalMap = p.normalMap; m.roughnessMap = p.roughnessMap;
  m.normalScale.set(normalScale, normalScale);
  m.needsUpdate = true;
  return m;
}

/** soft cloud-puff sprite for smoke (pre-lit from the upper-left) */
export function makePuff(size = 128, seed = 1): HTMLCanvasElement {
  const c = createSurface(); c.width = size; c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    const n = pfbm(u, v, 4, 4, seed, 5);
    const dens = clamp((1 - d) * 1.3 - (1 - n) * 0.75 + 0.1);
    const edge = dens * dens * (3 - 2 * dens);
    // fake self-shadow: density gradient toward the upper-left light
    const n2 = pfbm(u + 0.04, v + 0.04, 4, 4, seed, 5);
    const shade = clamp(0.62 + (n - n2) * 5.5);
    const i = (y * size + x) * 4;
    img.data[i] = shade * 255; img.data[i + 1] = shade * 255; img.data[i + 2] = shade * 255; img.data[i + 3] = edge * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
