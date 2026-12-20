/** V21. Metric chest rigs. Dimensions and hinge origins are set in royal.ts and relics.ts. */
import {buildRelic,relicMaterials} from "./relics";
import { buildRoyal, royalMaterials } from "./royal";
import * as THREE from "three";
import { type PBR, type RGB } from "./materials";

export const DIM = { W: 1.0, D: 0.6, H: 0.38, T: 0.03, FT: 0.035, LT: 0.022, LH: 0.2, CAP: 0.03, FOOT: 0.04 };

export interface ChestStyle {
  woodDark: RGB; woodLight: RGB; innerDark: RGB; innerLight: RGB;
  band: "iron" | "brass" | "bronze" | "silver" | "steel";
  trim: "iron" | "brass" | "bronze" | "silver";
  cloth: RGB; coin: THREE.ColorRepresentation; gem?: THREE.ColorRepresentation; gemKind?: "round" | "shard";
  seed: number; weather: number; glow: THREE.ColorRepresentation;
}
export const CHEST_STYLES: ChestStyle[] = [
  { woodDark: [30, 21, 15], woodLight: [104, 76, 50], innerDark: [58, 40, 26], innerLight: [150, 108, 70], band: "iron", trim: "bronze", cloth: [112, 92, 62], coin: "#b79a58", seed: 11, weather: 0.85, glow: "#ffb866" },
  { woodDark: [28, 30, 20], woodLight: [92, 90, 56], innerDark: [50, 48, 30], innerLight: [128, 120, 74], band: "bronze", trim: "bronze", cloth: [70, 92, 62], coin: "#9a8a4a", gem: "#2fd47c", gemKind: "round", seed: 23, weather: 0.8, glow: "#7dffb0" },
  { woodDark: [34, 19, 12], woodLight: [92, 54, 32], innerDark: [70, 30, 19], innerLight: [150, 88, 50], band: "brass", trim: "brass", cloth: [110, 30, 34], coin: "#e0b24a", gem: "#d9203a", gemKind: "round", seed: 37, weather: 0.45, glow: "#ffd27a" },
  { woodDark: [20, 15, 15], woodLight: [72, 46, 40], innerDark: [40, 28, 26], innerLight: [98, 62, 52], band: "iron", trim: "iron", cloth: [60, 36, 36], coin: "#7a6a62", gem: "#1b0f14", gemKind: "shard", seed: 41, weather: 0.6, glow: "#ff5a30" },
  { woodDark: [36, 40, 48], woodLight: [112, 122, 134], innerDark: [58, 64, 74], innerLight: [140, 150, 162], band: "silver", trim: "silver", cloth: [62, 74, 104], coin: "#c4ccd6", gem: "#9fc4ff", gemKind: "round", seed: 53, weather: 0.55, glow: "#a8c8ff" },
];

/* ───────────── geometry helpers ───────────── */
class GeoBuilder {
  pos: number[][] = [[], [], []]; nor: number[][] = [[], [], []]; uv: number[][] = [[], [], []];
  tri(g: number, p: THREE.Vector3[], n: THREE.Vector3[], t: [number, number][]) {
    // auto-orient: geometric normal must agree with supplied normals
    const e1 = p[1].clone().sub(p[0]), e2 = p[2].clone().sub(p[0]);
    const gn = e1.cross(e2);
    const avg = n[0].clone().add(n[1]).add(n[2]);
    const order = gn.dot(avg) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const i of order) { this.pos[g].push(p[i].x, p[i].y, p[i].z); this.nor[g].push(n[i].x, n[i].y, n[i].z); this.uv[g].push(t[i][0], t[i][1]); }
  }
  quad(g: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, ta: [number, number], tb: [number, number], tc: [number, number], td: [number, number]) {
    this.tri(g, [a, b, c], [n, n, n], [ta, tb, tc]);
    this.tri(g, [a, c, d], [n, n, n], [ta, tc, td]);
  }
  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const P: number[] = [], N: number[] = [], U: number[] = [];
    let start = 0;
    for (let g = 0; g < 3; g++) {
      P.push(...this.pos[g]); N.push(...this.nor[g]); U.push(...this.uv[g]);
      const cnt = this.pos[g].length / 3;
      if (cnt) geo.addGroup(start, cnt, g);
      start += cnt;
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    return geo;
  }
}

/** a curved (elliptical) shell sector with real thickness. groups: 0 outer face, 1 inner face, 2 edges/end-grain */
export function ringSolid(o: { cz: number; aO: number; bO: number; aI: number; bI: number; t0: number; t1: number; x0: number; x1: number; n?: number; vOff?: number }): THREE.BufferGeometry {
  const B = new GeoBuilder();
  const n = o.n ?? Math.max(4, Math.round((o.t1 - o.t0) * 10));
  const V = (x: number, a: number, b: number, th: number) => new THREE.Vector3(x, b * Math.sin(th), o.cz - a * Math.cos(th));
  const Nrm = (a: number, b: number, th: number, sign: number) => new THREE.Vector3(0, (Math.sin(th) / b) * sign, (-Math.cos(th) / a) * -1 * -1 * sign * -1).normalize();
  // outward normal in (y,z): gradient of ((z-cz)/a)^2+(y/b)^2 = (y/b², (z-cz)/a²) with z-cz = -a cosθ → (sinθ/b, -cosθ/a)
  const nrm = (a: number, b: number, th: number, sign: number) => new THREE.Vector3(0, (Math.sin(th) / b) * sign, (-Math.cos(th) / a) * sign).normalize();
  void Nrm;
  const th = (i: number) => o.t0 + ((o.t1 - o.t0) * i) / n;
  // arc length tables for UV
  const arc = (a: number, b: number) => { const s = [0]; for (let i = 1; i <= n; i++) { const p = V(0, a, b, th(i - 1)), q = V(0, a, b, th(i)); s.push(s[i - 1] + p.distanceTo(q)); } return s; };
  const sO = arc(o.aO, o.bO), sI = arc(o.aI, o.bI);
  const vo = o.vOff ?? 0;
  const KU = 1 / 0.6, KV = 1 / 0.12;
  for (let i = 0; i < n; i++) {
    const a0 = th(i), a1 = th(i + 1);
    for (const [aa, bb, sArr, g, sign] of [[o.aO, o.bO, sO, 0, 1], [o.aI, o.bI, sI, 1, -1]] as const) {
      const p00 = V(o.x0, aa, bb, a0), p10 = V(o.x1, aa, bb, a0), p01 = V(o.x0, aa, bb, a1), p11 = V(o.x1, aa, bb, a1);
      const n0 = nrm(aa, bb, a0, sign), n1 = nrm(aa, bb, a1, sign);
      const u0 = o.x0 * KU, u1 = o.x1 * KU, v0 = sArr[i] * KV + vo, v1 = sArr[i + 1] * KV + vo;
      B.tri(g, [p00, p10, p01], [n0, n0, n1], [[u0, v0], [u1, v0], [u0, v1]]);
      B.tri(g, [p10, p11, p01], [n0, n1, n1], [[u1, v0], [u1, v1], [u0, v1]]);
    }
    // end faces (end grain)
    for (const [x, sx] of [[o.x0, -1], [o.x1, 1]] as const) {
      const po0 = V(x, o.aO, o.bO, a0), po1 = V(x, o.aO, o.bO, a1), pi0 = V(x, o.aI, o.bI, a0), pi1 = V(x, o.aI, o.bI, a1);
      const nn = new THREE.Vector3(sx, 0, 0);
      B.quad(2, po0, po1, pi1, pi0, nn, [po0.z * 8, po0.y * 8], [po1.z * 8, po1.y * 8], [pi1.z * 8, pi1.y * 8], [pi0.z * 8, pi0.y * 8]);
    }
  }
  // seams at t0 / t1 (long grain)
  for (const [t, sg] of [[o.t0, -1], [o.t1, 1]] as const) {
    const tg = new THREE.Vector3(0, o.bO * Math.cos(t), o.aO * Math.sin(t)).normalize().multiplyScalar(sg);
    const a = V(o.x0, o.aO, o.bO, t), b = V(o.x1, o.aO, o.bO, t), c = V(o.x1, o.aI, o.bI, t), d = V(o.x0, o.aI, o.bI, t);
    B.quad(2, a, b, c, d, tg, [o.x0 * KU, 0], [o.x1 * KU, 0], [o.x1 * KU, 0.2], [o.x0 * KU, 0.2]);
  }
  return B.build();
}

export interface Mats {
  outer: THREE.MeshStandardMaterial; inner: THREE.MeshStandardMaterial; end: THREE.MeshStandardMaterial; edge: THREE.MeshStandardMaterial;
  band: THREE.MeshStandardMaterial; trim: THREE.MeshStandardMaterial; iron: THREE.MeshStandardMaterial; brass: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial; cloth: THREE.MeshStandardMaterial; coin: THREE.MeshStandardMaterial; parch: THREE.MeshStandardMaterial;
  all: THREE.Material[]; pbrs: PBR[];
}
export class Chest3D {
  root = new THREE.Group();
  body = new THREE.Group();
  lidPivot = new THREE.Group();
  lockPivot = new THREE.Group();   // dial + bolt
  boltPart = new THREE.Group();
  leftHandle = new THREE.Group();
  rightHandle = new THREE.Group();
  contents = new THREE.Group();
  emitter = new THREE.Object3D();   // cavity centre (smoke / energy origin)
  gapEmitter = new THREE.Object3D(); // front lid gap
  bookSlot = new THREE.Object3D();
  innerLight: THREE.PointLight;
  mats: Mats;

  private disposables: THREE.BufferGeometry[] = [];
  lidAngle = 0;

  constructor(public style: ChestStyle, public worldIdx: number, hi = true) {

    (this.mats = worldIdx === 2 ? royalMaterials() : relicMaterials(worldIdx));

    this.root.name = "CHEST_ROOT"; this.body.name = "BODY"; this.lidPivot.name = "LID_PIVOT"; this.lockPivot.name = "LOCK_PIVOT";
    this.leftHandle.name = "LEFT_HANDLE_PIVOT"; this.rightHandle.name = "RIGHT_HANDLE_PIVOT"; this.contents.name = "INTERIOR_CONTENTS"; this.emitter.name = "VFX_EMITTERS";
    this.root.add(this.body, this.lidPivot, this.lockPivot, this.leftHandle, this.rightHandle, this.contents, this.emitter);
    this.root.position.y = DIM.FOOT;

    if (worldIdx === 2) {
      buildRoyal(this);
    } else buildRelic(this);
    const H=this.lidPivot.position.y,D=-this.lidPivot.position.z-.03;
    this.emitter.position.set(0, 0.22, 0.0);
    this.gapEmitter.position.set(0, H + 0.01, D - 0.02);
    this.root.add(this.gapEmitter);
    this.contents.add(this.bookSlot);

    this.innerLight = new THREE.PointLight(new THREE.Color(style.glow), 0, 1.6, 1.6);
    this.innerLight.position.set(0, 0.3, 0.0);
    this.innerLight.castShadow = true;
    this.innerLight.shadow.mapSize.set(hi ? 1024 : 512, hi ? 1024 : 512);
    this.innerLight.shadow.bias = -0.0008; this.innerLight.shadow.normalBias = 0.012; this.innerLight.shadow.camera.near = 0.03; this.innerLight.shadow.camera.far = 2;
    this.root.add(this.innerLight);


    this.setLid(0);
    this.setLock(0);
  }
  dial!: THREE.Mesh; dialNotch!: THREE.Mesh; dialGrp = new THREE.Group();

  setLid(a: number) { this.lidAngle = a; this.lidPivot.rotation.x = -a; }
  setLock(p: number) {
    // p 0 locked → 1 released: dial turns 90°, bolt slides out of the hasp
    const e = p * p * (3 - 2 * p);
    this.dialGrp.rotation.z = e * (Math.PI / 2);
    this.boltPart.position.x = e * 0.045;
  }
  setHandles(l: number, r: number) { this.leftHandle.rotation.z = l; this.rightHandle.rotation.z = r; }

  dispose() {
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.mats.all.forEach((m) => m.dispose());
    this.mats.pbrs.forEach((p) => { p.map.dispose(); p.normalMap.dispose(); p.roughnessMap.dispose(); });
    this.disposables.forEach((g) => g.dispose());
  }
}
