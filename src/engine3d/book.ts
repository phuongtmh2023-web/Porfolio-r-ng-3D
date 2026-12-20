import {engraving} from './engravings';
import {stamp} from "./stamps";
import {ink,illustrations,type Zone} from '../engine/ink'
import { tooling, rulePaper, printArms, makeImpression, followPage } from "./binding";
import { relief } from "./royal";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Archive } from "../content/archives";
import { coverLettering, makeParchment, type PageSpec } from "../engine/paper";
import { audio } from "../engine/audio";
import { makeLeatherPBR, makePageEdge, makeMetal, pbr, pfbm, type PBR, type RGB } from "./materials";

export type PageState = "PAGE_IDLE" | "PAGE_CORNER_HOVER" | "PAGE_LIFTING" | "PAGE_CROSSING_SPINE" | "PAGE_DRAGGING" | "PAGE_CURLING" | "PAGE_TURNING" | "PAGE_SETTLING" | "PAGE_COMPLETE";
export interface Rect { x: number; y: number; w: number; h: number; m?: string }
export interface BookView {
  t: number; N: number; single: boolean; busy: boolean; state: PageState;
  left: PageSpec | null; right: PageSpec | null;
  rects: { left: Rect | null; right: Rect };
  cover: boolean; open: boolean;
}
type Quality = "ultra" | "high" | "balanced" | "mobile" | "performance";
interface Leaf { front: PageSpec; back: PageSpec }

import {Binding} from './ties'
export const BK = { Wp: 0.2, Hp: 0.28, cT: 0.006, m: 0.01, leaf: 0.0075 };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const COVER: PageSpec = { id: "cover", kind: "endpaper" };
const ENDP: PageSpec = { id: "endpaper", kind: "endpaper" };
const BLANK: PageSpec = { id: "blank", kind: "blank" };
const hashS = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

type Turning = { leaf: number; fwd: boolean; p: number; mode: "drag" | "anim" | "release"; from: number; to: number; t0: number; dur: number; done?: () => void; cornerY: number; vel: number; lastP: number; crossed: boolean };

export class Book3D {
  group = new THREE.Group();
  private inner = new THREE.Group();
  private impression?: THREE.Group;
  arch!: Archive;
  leaves: Leaf[] = [];
  t = 0; N = 0;
  single = false; quality: Quality = "high"; reduced = false;
  state: PageState = "PAGE_IDLE";
  coverFraction=0;
  strap = 0; seal = 0;
  revision=0
  editing=false
  zones=new Map<string,Zone[]>()
  private resolution=1200
  resolutionFor(z:number){
    if(z<1.31||this.resolution>=1800||this.busy)return
    this.resolution=1800
    this.resetInk()
    this.refresh(true)
  }
  private resetInk(){
    this.texCache.forEach(t=>t.dispose());this.texCache.clear();this.zones.clear()
    this.revision++
  }
  replace(a:Archive,focus?:string){
    if(this.busy)return
    this.arch=a
    if(this.foil){
      coverLettering(a,this.foil.image as HTMLCanvasElement)
      this.foil.needsUpdate=true
    }
    this.layout(a)
    const i=a.pages.findIndex(p=>p.id===focus)
    this.t=focus==='toc'?1:i<0?Math.min(this.N-(this.single?1:0),this.t):this.single?i+2:Math.floor((i+1)/2)+1
    this.resetInk();this.refresh(true)
  }
  visible = false;
  // hooks supplied by the stage
  project: (v: THREE.Vector3) => { x: number; y: number } = () => ({ x: 0, y: 0 });
  rayTo: (e: PointerEvent) => { x: number; y: number } | null = () => null;
  canvas: HTMLCanvasElement | null = null;

  private loadTok = 0;
  private turning: Turning | null = null;
  private peek = 0; private peekTarget = 0; private cornerY = 0;
  private listeners: ((v: BookView) => void)[] = [];
  private evt: ((n: string) => void) | null = null;
  private snd: ReturnType<typeof audio.page> | null = null;
  private settleT = 0; private chain = 0; private pointerId = -1;
  private paper: RGB = [200, 180, 140];
  private baseR: HTMLCanvasElement[] = []; private baseL: HTMLCanvasElement[] = [];
  private foil?: THREE.CanvasTexture; private endp!: HTMLCanvasElement;
  private texCache = new Map<string, THREE.CanvasTexture>();
  private nPages = 3; private Ttot = 0.0225;
  // meshes
  private coverLeaf = new THREE.Group(); private pastedown!: THREE.Mesh; private pasteMat!: THREE.MeshStandardMaterial;
  private backCover!: THREE.Mesh;
  private fibreCanvas?: HTMLCanvasElement;
  private stackState = new WeakMap<THREE.BufferGeometry, {h:number; open:boolean}>();
  private spineRadius = new Float64Array(29*101);
  private spineAngle = NaN;
  private leafRest = new Float64Array(61);
  private leafCurl = new Float64Array(61);
  private spine!: THREE.Mesh; private spineGeo!: THREE.BufferGeometry;
  private stacks: Record<"-1" | "1", { mesh: THREE.Mesh; geo: THREE.BufferGeometry; top: THREE.MeshStandardMaterial }> = {} as never;
  private leafMesh!: THREE.Group; private leafGeo!: THREE.PlaneGeometry; private leafFront!: THREE.MeshStandardMaterial; private leafBack!: THREE.MeshStandardMaterial;
  binding?:Binding;
  setTie(value:number){
    this.strap=value;this.seal=Math.min(1,value*2)
    this.binding?.set(value)

  }
  private edgeMat!: THREE.MeshStandardMaterial; private leatherMat!: THREE.MeshStandardMaterial; private fibreNormal!: THREE.CanvasTexture;
  private pbrs: PBR[] = [];

  constructor() { this.group.add(this.inner); this.group.name = "ARCHIVE_ROOT"; }

  on(cb: (v: BookView) => void) { this.listeners.push(cb); return () => { this.listeners = this.listeners.filter((l) => l !== cb); }; }
  onEvent(cb: (n: string) => void) { this.evt = cb; }
  private emit() { const v = this.view(); this.listeners.forEach((l) => l(v)); }
  private fire(n: string) { this.evt?.(n); }
  get busy() { return !!this.turning || this.state === "PAGE_SETTLING"; }

  /* ───────────────────────── build ───────────────────────── */
  private layout(arch:Archive){
    const items: PageSpec[] = arch.pages.map((p, i) => ({ id: p.id, kind: "content", page: p, folio: i + 1, index: i }));
    const toc: PageSpec = { id: "toc", kind: "toc" }, colo: PageSpec = { id: "colophon", kind: "colophon" };
    this.leaves = [{ front: COVER, back: this.single ? ENDP : toc }];
    if (this.single) [toc, ...items, colo].forEach((s) => this.leaves.push({ front: s, back: BLANK }));
    else { const c = items.length % 2 ? [...items, colo] : items; for (let i = 0; i < c.length; i += 2) this.leaves.push({ front: c[i], back: c[i + 1] }); }
    this.N = this.leaves.length;
    this.nPages = Math.max(1, this.N - 1);
  }
  async load(arch: Archive, opts: { single: boolean; quality: Quality; reduced: boolean }) {
    const my = ++this.loadTok;
    const pages=illustrations(arch).then(()=>null,error=>({error}))
    this.arch = arch; this.single = opts.single; this.quality = opts.quality; this.reduced = opts.reduced;
    this.paper = arch.worldIdx===2 ? [205,177,142] : ([[202,178,142],[201,179,132],[],[186,145,104],[215,190,151]][arch.worldIdx] as RGB); this.strap = 0; this.seal = 0; this.turning = null; this.chain++; this.t = 0;this.peek=this.peekTarget=0;this.state="PAGE_IDLE";
    this.resolution=1200;this.layout(arch)
    this.Ttot = [.034,.041,.036,.039,.033][arch.worldIdx];
    this.disposeMeshes();
    const T0 = performance.now(); const lg = (n: string) => { if (location.search.includes("debug")) console.info("[book]", n, (performance.now() - T0) | 0); };
    const tick = () => new Promise((r) => setTimeout(r, 0));
    const hi = this.quality === "ultra" || this.quality === "high";
    const tw = hi ? 768 : 512, th = Math.round(tw / 0.72);
    this.baseR = []; this.baseL = [];
    for (let v = 0; v < 2; v++) {
      const c = makeParchment(tw, th, this.paper.map((x, i) => x * (0.97 + v * 0.025 - (i === 2 ? 0.02 * v : 0))) as RGB, !!arch.cover.burn, arch.worldIdx * 5 + v + 1);
      rulePaper(c);
      const l = document.createElement("canvas"); l.width = tw; l.height = th;
      const g = l.getContext("2d")!; g.translate(tw, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
      this.baseR.push(c); this.baseL.push(l);
      await tick(); if (my !== this.loadTok) return;
    }
    lg("parchment"); if (my !== this.loadTok) return;
    this.endp = document.createElement("canvas"); this.endp.width = tw; this.endp.height = th;
    { const g = this.endp.getContext("2d")!; g.drawImage(this.baseR[0], 0, 0); g.globalCompositeOperation = "multiply"; g.fillStyle = "rgb(232,222,205)"; g.fillRect(0, 0, tw, th); }
    lg("cover");
    const leatherBase:RGB = arch.worldIdx===2 ? [75,21,23] : ([[67,39,23],[63,44,23],[],[83,24,14],[14,25,54]][arch.worldIdx] as RGB);
    const leather = makeLeatherPBR(leatherBase, arch.worldIdx + 5, 512); this.pbrs.push(leather);
    for(const tex of [leather.map,leather.normalMap,leather.roughnessMap]) {
      tex.repeat.set(3.17,4.31);
      
    }
    await tick();
    const failure=await pages
    if(my!==this.loadTok)return
    if(failure)throw failure.error
    lg("leather");
    this.build(leather);
    lg("build");
    this.refresh(true);
    lg("refresh");
    this.emit();
  }

  private disposeMeshes() {
    this.foil?.dispose();this.foil=undefined
    this.binding?.dispose()
    this.inner.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of [o.material].flat())m.dispose()})
    while (this.inner.children.length) { const c = this.inner.children.pop()!; c.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); }
    this.coverLeaf.clear();this.fibreNormal?.dispose();this.zones.clear()
    this.texCache.forEach((t) => t.dispose()); this.texCache.clear();
    this.pbrs.forEach((p) => { p.map.dispose(); p.normalMap.dispose(); p.roughnessMap.dispose(); }); this.pbrs = [];
  }

  private std(o: THREE.MeshStandardMaterialParameters) { return new THREE.MeshStandardMaterial(o); }

  private build(leather: PBR) {
    const { Wp, Hp, cT, m } = BK, T = this.Ttot, zc = T / 2;
    const arch = this.arch, metal = new THREE.Color(arch.cover.metal);
    const royal=true;
    // fibre normal for paper
    // The fibre normal is identical across worlds. Reuse only CPU pixels.
    const fib = this.fibreCanvas ?? document.createElement("canvas");
    if(!this.fibreCanvas){ fib.width = 256; fib.height = 256;
    { const g = fib.getContext("2d")!; const im = g.createImageData(256, 256); const hh = new Float32Array(256 * 256);
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) hh[y * 256 + x] = pfbm(x / 256, y / 256, 24, 24, 5, 3) * 0.7 + pfbm(x / 256, y / 256, 90, 8, 9, 2) * 0.3;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const dx = hh[y * 256 + ((x + 1) & 255)] - hh[y * 256 + ((x + 255) & 255)], dy = hh[((y + 1) & 255) * 256 + x] - hh[((y + 255) & 255) * 256 + x]; const l = Math.hypot(dx * 2.2, dy * 2.2, 1); const i = (y * 256 + x) * 4; im.data[i] = (-dx * 2.2 / l * 0.5 + 0.5) * 255; im.data[i + 1] = (dy * 2.2 / l * 0.5 + 0.5) * 255; im.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0); }
      this.fibreCanvas = fib;
    }
    this.fibreNormal = new THREE.CanvasTexture(fib); this.fibreNormal.wrapS = this.fibreNormal.wrapT = THREE.RepeatWrapping; this.fibreNormal.repeat.set(3, 4);
    const edge = makePageEdge(this.paper, arch.worldIdx + 3, !!arch.cover.burn); this.pbrs.push(edge);
    this.edgeMat = this.std({ map: edge.map, normalMap: edge.normalMap, roughnessMap: edge.roughnessMap, roughness: 1 });
    this.leatherMat = this.std({ map: leather.map, normalMap: leather.normalMap, roughnessMap: leather.roughnessMap, roughness: 1, color: "#ffffff" });
    this.leatherMat.normalScale.set(1.2, 1.2);

    if(royal){
      this.leatherMat.normalScale.setScalar(.52);
      this.leatherMat.roughness=.87;this.leatherMat.color.set([0xc2b9a9,0xc2b997,0xd3b5b0,0xe3c5aa,0xc5d6ff][arch.worldIdx]);
      this.edgeMat.color.set(0xd9c49e);
      this.edgeMat.normalScale.setScalar(.44);
    }
    // back cover
    const Wc = Wp + m, Hc = Hp + 0.018;
    const bg = new RoundedBoxGeometry(Wc, Hc, cT, 2, 0.0022);
    this.backCover = new THREE.Mesh(bg, this.leatherMat);
    this.backCover.position.set(Wc / 2, 0, -cT / 2); this.backCover.castShadow = true; this.backCover.receiveShadow = true;
    this.inner.add(this.backCover);
    // front cover leaf (pivot on the spine axis, z = T/2)
    this.coverLeaf.position.set(0, 0, zc);
    const fg = new RoundedBoxGeometry(Wc, Hc, cT, 2, 0.0022);
    const front = new THREE.Mesh(fg, this.leatherMat);
    front.position.set(Wc / 2, 0, T / 2 + cT / 2); front.castShadow = true; front.receiveShadow = true; this.coverLeaf.add(front);
    // pastedown (the page glued inside the cover — it IS leaves[0].back)
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.Float32BufferAttribute([0, -Hp / 2, 0, Wp, -Hp / 2, 0, Wp, Hp / 2, 0, 0, Hp / 2, 0], 3));
    pg.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
    pg.setAttribute("uv", new THREE.Float32BufferAttribute([1, 0, 0, 0, 0, 1, 1, 1], 2)); pg.setIndex([0, 2, 1, 0, 3, 2]);
    this.pasteMat = this.std({ roughness: 0.9, normalMap: this.fibreNormal, vertexColors: true });
    pg.setAttribute("color", new THREE.Float32BufferAttribute(new Array(12).fill(1), 3));
    this.pastedown = new THREE.Mesh(pg, this.pasteMat); this.pastedown.position.z = T / 2 - 0.0004; this.pastedown.receiveShadow = true; this.coverLeaf.add(this.pastedown);
    // front-cover brass details: corner guards (metal, real geometry)
    const metalPBR = makeMetal("brass", this.arch.worldIdx + 2, 256); this.pbrs.push(metalPBR);
    const cornerMat = this.std({ map: metalPBR.map, normalMap: metalPBR.normalMap, roughnessMap: metalPBR.roughnessMap, metalness: 0.9, roughness: 1, color: metal.clone().lerp(new THREE.Color("#fff"), 0.35) });
    if(arch.worldIdx===2)tooling(this.coverLeaf,T/2+cT+.0001);
    else stamp(this.coverLeaf,arch.worldIdx,T/2+cT,Wc,Hc,this.leatherMat,cornerMat);
    if(arch.worldIdx===3)for (const [cx, cy] of [[Wc - 0.012, Hc / 2 - 0.012], [Wc - 0.012, -Hc / 2 + 0.012]] as const) {
      const c = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.026, 0.0024, 2, 0.001), cornerMat); c.position.set(cx, cy, T / 2 + cT + 0.0011); c.castShadow = true; this.coverLeaf.add(c);
    }
    // Title stamped on the rotating cover, outside the cord, crown and
    // corner filigree. The Emerald board carries raised roots, so its
    // label sits on a narrow bound leather strip above the root relief.
    this.foil=new THREE.CanvasTexture(coverLettering(arch))
    this.foil.colorSpace=THREE.SRGBColorSpace;this.foil.anisotropy=8
    const nameplate=this.std({map:this.foil,transparent:true,depthWrite:false,
      metalness:.39,roughness:.39,polygonOffset:true,polygonOffsetFactor:-1,
      polygonOffsetUnits:-1})
    const width=[.127,.15,.145,.14,.126][arch.worldIdx]
    const y=[-.096,-.108,-.064,-.077,-.108][arch.worldIdx]
    let z=T/2+cT+.00017
    if(arch.worldIdx===1){
      const strip=new THREE.Mesh(new RoundedBoxGeometry(width+.006,.032,.003,3,.0014),this.leatherMat)
      strip.position.set(Wc*.5,y,z+.0019);this.coverLeaf.add(strip)
      z+=.00353
    }
    const titleMesh=new THREE.Mesh(new THREE.PlaneGeometry(width,width*216/1152),nameplate)
    titleMesh.name='Gilt title';titleMesh.position.set(Wc*.5,y,z)
    this.coverLeaf.add(titleMesh)
    this.inner.add(this.coverLeaf);
    // spine
    this.spineGeo = new THREE.PlaneGeometry(1, 1, 28, royal?100:90);
    if(royal)this.spineGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(29*101*3).fill(1),3));
    this.spine = new THREE.Mesh(this.spineGeo, new THREE.MeshStandardMaterial({ map: leather.map, normalMap: leather.normalMap, roughnessMap: leather.roughnessMap, roughness: 1, side: THREE.DoubleSide }));
    if(royal){
      const sm=this.spine.material as THREE.MeshStandardMaterial;
      sm.vertexColors=true;sm.normalScale.setScalar(.23);
    }
    this.spine.castShadow = true; this.spine.receiveShadow = true; this.inner.add(this.spine);
    this.buildSpine();
    this.updateSpine(0);
    // stacks
    for (const s of [-1, 1] as const) {
      const geo = this.makeStackGeo(s);
      const top = this.std({ roughness: 0.92, normalMap: this.fibreNormal, vertexColors: true });
      const mesh = new THREE.Mesh(geo, [top, this.edgeMat]); mesh.castShadow = true; mesh.receiveShadow = true;
      this.inner.add(mesh);
      this.stacks[String(s) as "-1" | "1"] = { mesh, geo, top };
    }
    // the turning leaf
    this.leafGeo = new THREE.PlaneGeometry(1,1,60,22);
    if(royal){

      // Three's plane runs top to bottom. The deformer writes bottom to top.
      const ix=this.leafGeo.index!;
      for(let i=0;i<ix.count;i+=3){
        const b=ix.getX(i+1);ix.setX(i+1,ix.getX(i+2));ix.setX(i+2,b);
      }
    }
    const cols = new Float32Array(this.leafGeo.attributes.position.count * 3).fill(1); this.leafGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    this.leafFront = this.std({ roughness: 0.9, normalMap: this.fibreNormal, vertexColors: true, side: THREE.FrontSide, emissive: new THREE.Color(this.paper[0] / 255, this.paper[1] / 255, this.paper[2] / 255).multiplyScalar(0.05) });
    this.leafBack = this.std({ roughness: 0.9, normalMap: this.fibreNormal, vertexColors: true, side: THREE.BackSide, emissive: new THREE.Color(this.paper[0] / 255, this.paper[1] / 255, this.paper[2] / 255).multiplyScalar(0.05) });
    if(royal){
      this.leafFront.emissive.set(0);this.leafBack.emissive.set(0);
      this.leafFront.normalScale.setScalar(.28);this.leafBack.normalScale.setScalar(.28);
      this.pasteMat.normalScale.setScalar(.28);
      for(const s of Object.values(this.stacks))s.top.normalScale.setScalar(.28);
    }
    this.leafMesh = new THREE.Group();
    const lf = new THREE.Mesh(this.leafGeo, this.leafFront), lb = new THREE.Mesh(royal?this.leafGeo.clone():this.leafGeo, this.leafBack);
    if(royal){
      this.leafBack.side=THREE.FrontSide;
      const ix=lb.geometry.index!;
      for(let i=0;i<ix.count;i+=3){
        const b=ix.getX(i+1);ix.setX(i+1,ix.getX(i+2));ix.setX(i+2,b);
      }
      lf.name="Recto";lb.name="Verso";
      // Curl affects positions and normals only. Keep UVs and gutter tone resident.
      for(const mesh of [lf,lb]){
        const a=mesh.geometry.attributes;
        (a.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
        (a.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
        for(let j=0;j<=22;j++)for(let i=0;i<=60;i++){
          const s=i/60,k=j*61+i,shade=1-.32*Math.exp(-s*12);
          a.uv.setXY(k, mesh===lf?s:1-Math.fround(s),j/22);
          a.color.setXYZ(k,shade,shade,shade);
        }
      }
    }
    lf.castShadow = lb.castShadow = true; lf.receiveShadow = lb.receiveShadow = true;
    lf.customDepthMaterial = lb.customDepthMaterial = undefined;
    this.leafMesh.add(lf, lb); this.leafMesh.visible = false; this.inner.add(this.leafMesh);
    this.impression=arch.worldIdx===2 ? makeImpression(relief("cipher",.017,.023,.0007)) : undefined;
    if(this.impression)this.inner.add(this.impression);
    this.binding=new Binding(arch.worldIdx,Wc,T+cT);this.inner.add(this.binding.group);this.coverLeaf.add(this.binding.receiver)
  }

  /* ───── stacks: a block whose top follows the gutter curve ───── */
  private get NX(){return 48} private get KZ(){return 48}
  private get endRows(){return 29}
  private makeStackGeo(side: -1 | 1) {
    const NX = this.NX, KZ = this.KZ;
    const geo = new THREE.BufferGeometry();
    const nTop = (NX + 1) * 2, nHead = (NX + 1) * this.endRows, nFore = (KZ + 1) * 2;
    const total = nTop + nHead * 2 + nFore;
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(total * 3), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(total * 2), 2));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(total * 3).fill(1), 3));
    const idx: number[] = [], topIdx: number[] = [], edgeIdx: number[] = [];
    for (let i = 0; i < NX; i++) { const a = i * 2; topIdx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    const strip = (base: number, n: number, into: number[]) => { for (let i = 0; i < n; i++) { const a = base + i * 2; into.push(a, a + 1, a + 3, a, a + 3, a + 2); } };
    for(const base of [nTop,nTop+nHead]){
      for(let i=0;i<NX;i++)for(let k=0;k<this.endRows-1;k++){
        const a=base+i*this.endRows+k,b=a+this.endRows;
        edgeIdx.push(a,a+1,b+1,a,b+1,b);
      }
    }
    strip(nTop + nHead * 2, KZ, edgeIdx);
    idx.push(...topIdx, ...edgeIdx);
    geo.setIndex(idx);
    geo.addGroup(0, topIdx.length, 0); geo.addGroup(topIdx.length, edgeIdx.length, 1);
    (geo as unknown as { _side: number })._side = side;
    this.writeStack(geo, side, 0.01, 1, 0, true);
    return geo;
  }
  /** z of the top surface for a stack of height h (gutter dip toward the binding) */
  private zTop(x: number, h: number) { const zA = this.Ttot / 2; const k = Math.exp(-Math.pow(x / 0.026, 1.3)); return h + (zA - h) * k + (this.t>0 ? .004*Math.sin(Math.PI*x/BK.Wp)*Math.exp(-x/.145) : 0); }
  private writeStack(geo: THREE.BufferGeometry, side: -1 | 1, h: number, _a: number, _b: number, fixWinding = false) {
    void _a; void _b;
    // zTop depends on open/closed state as well as stack height. The actual
    // page number and cover angle alone never change these buffers.
    const open=this.t>0, prior=this.stackState.get(geo);
    if(!fixWinding && prior?.h===h && prior.open===open)return;
    this.stackState.set(geo,{h,open});
    const { Wp, Hp } = BK, NX = this.NX, KZ = this.KZ;
    const P = geo.attributes.position as THREE.BufferAttribute, U = geo.attributes.uv as THREE.BufferAttribute, C = geo.attributes.color as THREE.BufferAttribute;
    const nTop = (NX + 1) * 2, nHead = (NX + 1) * this.endRows;
    const wob = (z: number, y: number) => (pfbm(z * 40 + 3, y * 7, 8, 8, 5, 2) - 0.5) * 0.004 + (z > 0 ? Math.sin(z * 90) * 0.0004 : 0);
    for (let i = 0; i <= NX; i++) {
      const x = (i / NX) * Wp;
      const z = this.zTop(x, h);
      const gut = 1 - 0.42 * Math.exp(-x / 0.02) * (this.Ttot > 0 ? 1 : 0);
      for (let j = 0; j < 2; j++) {
        const y = (j ? 1 : -1) * Hp / 2, k = i * 2 + j;
        const xe = x + (i === NX ? wob(z, y) : 0);
        P.setXYZ(k, side * xe, y, z);
        U.setXY(k, side > 0 ? x / Wp : 1 - x / Wp, j);
        if(fixWinding)C.setXYZ(k, gut, gut, gut);
      }
      for (const [vy, base] of [[Hp / 2, nTop], [-Hp / 2, nTop + nHead]] as const) {
        const k0 = base + i * this.endRows;
        if(true){
          // The exposed ends have separate, uneven ridges for grouped signatures.
          for(let n=0;n<this.endRows;n++){
            const f=n/(this.endRows-1);
            const run=.00034*Math.sin(37*x+n*1.4)+.00019*Math.sin(106*x+2.7*n);
            const lift=Math.sin(Math.PI*f);
            const exposed=n%2===0?-.00031:.00046;
            const depth=vy+Math.sign(vy)*(run+exposed)*lift;
            const edgeX=x+(i===NX?wob(f*z,vy):0);
            P.setXYZ(k0+n,side*edgeX,depth,f*z+run*.39*lift*Math.min(1,z/.015));
            U.setXY(k0+n,(x/Wp)*1.2,f*z/.059);
          }
          continue;
        }
        const shrink = 0.0006 * Math.sin(i * 1.7 + (vy > 0 ? 1 : 3));
        P.setXYZ(k0, side * x, vy + shrink, 0); P.setXYZ(k0 + 1, side * x, vy + shrink, z);
        U.setXY(k0, (x / Wp) * 1.6, 0); U.setXY(k0 + 1, (x / Wp) * 1.6, Math.max(0.02, z / .074));
      }
    }
    const nBase = nTop + nHead * 2;
    for (let k = 0; k <= KZ; k++) {
      const z = (h * k) / KZ;
      for (let j = 0; j < 2; j++) {
        const y = (j ? 1 : -1) * Hp / 2, q = nBase + k * 2 + j;
        P.setXYZ(q, side * (Wp + wob(z, y) + 0.0012 * Math.sin(z * 150)), y, z);
        U.setXY(q, j * 1.8, z / .074);
      }
    }
    P.needsUpdate = true; U.needsUpdate = true;
    if (fixWinding) {
      P.setUsage(THREE.DynamicDrawUsage); U.setUsage(THREE.DynamicDrawUsage);
      // make each triangle face outward (top: +z, head: +y, tail: -y, fore: ±x) once, at creation
      const index = geo.index!; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const want = (vi: number) => (vi < nTop ? new THREE.Vector3(0, 0, 1) : vi < nTop + nHead ? new THREE.Vector3(0, 1, 0) : vi < nTop + nHead * 2 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(side, 0, 0));
      for (let i = 0; i < index.count; i += 3) {
        const i0 = index.getX(i), i1 = index.getX(i + 1), i2 = index.getX(i + 2);
        a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2);
        const n = b.sub(a).cross(c.sub(a));
        if (n.dot(want(i0)) < 0) { index.setX(i + 1, i2); index.setX(i + 2, i1); }
      }
    }
    geo.computeVertexNormals();
    if(fixWinding)(geo.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
  }

  /* ───── spine: a leather strip bending around the spine axis, with raised cords ───── */
  private buildSpine() {
    this.spineAngle = NaN;
    const { Hp, cT } = BK, T = this.Ttot, R = T / 2 + cT;
    const g = this.spineGeo, P = g.attributes.position as THREE.BufferAttribute, U = g.attributes.uv as THREE.BufferAttribute;
    const nx = 28, ny = 100, Hc = Hp + 0.018;
    P.setUsage(THREE.DynamicDrawUsage);
    (g.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const royal=true;
    const cords = royal ? [-.104,-.034,.034,.104] : [-0.105, -0.052, 0, 0.052, 0.105];
    for (let j = 0; j <= ny; j++) {
      let y = royal ? Math.max(-.5,Math.min(.5,(j-7)/(ny-14)-.5))*Hc : (j / ny - 0.5) * Hc;
      let bump = 0; for (const c of cords) bump += 0.0022 * Math.exp(-Math.pow((y - c) / 0.0075, 2));
      for (let i = 0; i <= nx; i++) {
        let r = R + bump * Math.sin((i / nx) * Math.PI) * (royal?1.7:1.0) + 0.0003;
        if(royal){
          const ends=Math.min(j,ny-j);
          const band=[.00025,.014,.016,.0178,.0197,.021,.0227];
          if(ends<7){
            const rolled=[-.0026,-.0026,-.0019,-.0006,-.00032,-.0008,-.0012];
            r=band[ends]+(ends>1?.00035*Math.sin(i*1.8):0);
            y=(j<ny/2?-1:1)*(Hc/2+rolled[ends]);
          }
          const gilt=cords.some(t=>Math.abs(Math.abs(y-t)-.006)<.00155);
          const stitch=ends>=2 && ends<=5 && i%4<2;
          const intensity=stitch?7:gilt?5:1;
          const c=this.arch.worldIdx
          if(c===2)g.attributes.color.setXYZ(j*(nx+1)+i,intensity,stitch?35:intensity**1.54,stitch?17:intensity**1.03);
          else g.attributes.color.setXYZ(j*(nx+1)+i,stitch?7:gilt?3:1,stitch?5:gilt?2:1,stitch?3:gilt?1.25:1);
        }
        const k = j * (nx + 1) + i;
        this.spineRadius[k]=r;
        P.setY(k,y);
        U.setXY(k, (i / nx) * 0.35, (j / ny));
      }
    }
  }

  private updateSpine(alpha: number) {
    if(this.spineAngle===alpha)return;
    this.spineAngle=alpha;
    // Keep rolled edges, raised cords and stitching. The 101 samples
    // along each rib share its angle, including the lateral offset.
    const g=this.spineGeo, P=g.attributes.position;
    const a0=Math.PI/2+alpha, a1=3*Math.PI/2, cos=Math.cos(alpha), zc=this.Ttot/2;
    for(let i=0;i<=28;i++){
      const a=a0+((a1-a0)*i)/28, dx=.0025*(cos+(i/28)*(1-cos));
      const c=Math.cos(a), s=Math.sin(a);
      for(let k=i;k<P.count;k+=29){
        const r=this.spineRadius[k];
        P.setX(k,r*c+dx); P.setZ(k,zc+r*s);
      }
    }
    P.needsUpdate=true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
    this.spine.visible = alpha < Math.PI - 0.02;
  }

  /* ───────────────────────── textures ───────────────────────── */
  private tex(spec:PageSpec|null,side:"left"|"right",_text=true){
    const s=spec??BLANK,key=side+'|'+s.id
    const cached=this.texCache.get(key)
    if(cached){this.texCache.delete(key);this.texCache.set(key,cached);return cached}
    const i=hashS(s.id)%2
    const base=s.kind==='endpaper'?this.endp:side==='left'?this.baseL[i]:this.baseR[i]
    let c=base
    if(s.kind!=='blank'&&s.kind!=='endpaper'){
      c=document.createElement('canvas')
      c.width=this.resolution;c.height=Math.round(c.width*1.4)
      const g=c.getContext('2d')!
      g.drawImage(base,0,0,c.width,c.height)
      const lay=ink(g,s,this.arch,side)
      this.zones.set(s.id,lay.zones)
      const royal=this.arch.worldIdx===2
      if(s.kind==='toc'||(s.index===0&&!royal&&lay.y<900&&!s.page?.blocks.some(b=>b.t==='image'))){
        const factor=Math.min(1,(1210-lay.y)/560)
        if(factor>.25){
          g.save()
          g.translate(c.width*.5,c.height*((lay.y+1230)/2800))
          g.scale(factor,factor)
          g.translate(-c.width*.5,-c.height*.693)
          if(royal)printArms(g,c.width,c.height)
          else engraving(g,this.arch.worldIdx,s.kind==='content')
          g.restore()
        }
      }
    }
    const t=new THREE.CanvasTexture(c)
    t.name='Ink '+s.id;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8
    this.texCache.set(key,t)
    if(this.texCache.size>7){
      const old=this.texCache.keys().next().value!
      this.texCache.get(old)?.dispose();this.texCache.delete(old)
    }
    return t
  }

  /* ───────────────────────── layout / counts ───────────────────────── */
  private counts() {
    const nR = this.N - Math.max(this.t, 1), nL = Math.max(this.t, 1) - 1;
    return { nR, nL };
  }

  /** update everything that depends on t / turning state */
  refresh(force = false) {
    if (!this.arch) return;
    const { nR, nL } = this.counts();
    const tr = this.turning;
    const withText = true;
    this.revision++;
    let dropR = 0, growL = 0, p = 0, coverP = this.t >= 1 ? 1 : 0, leafIdx = -1, fwd = true;
    if (tr) { p = tr.p; leafIdx = tr.leaf; fwd = tr.fwd; }
    const peekOn = !tr && this.peek > 0.004 && this.t >= 1 && this.t < this.N;
    if (peekOn) { p = this.peek; leafIdx = this.t; fwd = true; }
    if (leafIdx === 0) coverP = p;
    // heights (leaves counted on each side). The turning leaf belongs to the side it started on until it lands.
    const thk = this.Ttot/this.nPages;
    let nRn = nR, nLn = nL;
    const turningPage = leafIdx >= 1;
    if (turningPage) {
      dropR = smooth(p / 0.12); growL = smooth((p - 0.85) / 0.15);
      // forward: leaf counted in nR ; backward: leaf counted in nL (it is currently on the left)
      if (fwd && !tr) { /* peek */ }
    }
    let hR: number, hL: number;
    if (turningPage) {
      if (tr && !tr.fwd) { // leaf started on the left (counted in nL)
        hL = thk * (nL - dropLeft(p)); hR = thk * (nR + growRight(p));
      } else { hR = thk * (nRn - dropR); hL = thk * (nLn + growL); }
    } else { hR = thk * nRn; hL = thk * nLn; }
    function dropLeft(pp: number) { return smooth((1 - pp) / 0.12); }
    function growRight(pp: number) { return smooth(((1 - pp) - 0.85) / 0.15); }

    // cover
    const e = smooth(coverP);
    this.coverFraction=e;
    this.coverLeaf.rotation.y = -Math.PI * e;
    this.updateSpine(Math.PI * e);
    this.inner.position.x = -((BK.Wp + BK.m) / 2) * (1 - e);
    // pastedown texture follows leaves[0].back
    const pdSpec = this.leaves[0].back;
    this.setTex(this.pasteMat, this.tex(pdSpec, "left", withText), "pd" + pdSpec.id + withText);
    this.pastedown.visible = hL<.0004||coverP<1;

    // which page is visible on top of each stack
    const topIdxR = this.t - 0 + (turningPage && fwd ? 1 : 0); // leaf index whose FRONT shows on the right
    let rSpec: PageSpec | null = null, lSpec: PageSpec | null = null;
    if (this.t < this.N) rSpec = this.leaves[Math.max(this.t, 0)].front;
    if(leafIdx===0)rSpec=this.leaves[1].front;
    if (this.t >= 1) lSpec = this.leaves[this.t - 1].back;
    if (turningPage && tr?.fwd !== false) {
      // forward turn of leaf k = t : the right stack reveals leaf k+1 front, left shows leaf k-1 back until landing
      rSpec = this.t + 1 < this.N ? this.leaves[this.t + 1].front : null;
      lSpec = this.t >= 1 ? this.leaves[this.t - 1].back : null;
    } else if (turningPage && tr && !tr.fwd) {
      // backward turn of leaf k = t-1 (currently left): left reveals leaf k-1 back, right shows leaf t front
      rSpec = this.t < this.N ? this.leaves[this.t].front : null;
      lSpec = this.t - 2 >= 0 ? this.leaves[this.t - 2].back : null;
    }
    void topIdxR;
    const R = this.stacks["1"], L = this.stacks["-1"];
    const rBlank = !rSpec || nRn - (turningPage && fwd ? dropR : 0) <= 0.001 && !turningPage && nR === 0;
    this.setTex(R.top, this.tex(rSpec, "right", withText), "r" + (rSpec?.id ?? "x") + withText);
    this.setTex(L.top, this.tex(lSpec, "left", withText), "l" + (lSpec?.id ?? "x") + withText);
    void rBlank;
    this.writeStack(R.geo, 1, hR, 0, 0);
    this.writeStack(L.geo, -1, hL, 0, 0);
    R.mesh.visible = hR > 0.0004 || (hR >= 0 && nR > 0); L.mesh.visible = hL > 0.0004 || nL > 0;
    this.hR = hR; this.hL = hL;

    // turning leaf
    if (turningPage) {
      const leaf = this.leaves[leafIdx];
      this.setTex(this.leafFront, this.tex(leaf.front, "right", true), "lf" + leaf.front.id);
      const bt = this.tex(leaf.back, "left", true);
      this.setTex(this.leafBack, bt, "lb" + leaf.back.id);
      this.leafMesh.visible = true;
      const rest = tr ? (tr.fwd ? { r: thk * nR, l: thk * (nL + 1) } : { r: thk * (nR + 1), l: thk * nL }) : { r: thk * nR, l: thk * (nL + 1) };
      this.bendLeaf(p, tr ? tr.cornerY : this.cornerY, rest.r, rest.l, peekOn);
    } else {
      this.leafMesh.visible=false;
      // Prepare the first revealed page with the hidden leaf so it can
      // be uploaded before the cover starts rotating.
      if(this.t===0 && !tr && this.leaves[1]){
        const first=this.leaves[1].front;
        this.setTex(this.leafFront,this.tex(first,"right"),"lf"+first.id);
      }
    }

    if(this.impression){
      const seal=this.impression;
      seal.visible=this.single ? (leafIdx===2 || rSpec===this.leaves[2].front) : (leafIdx===1 || (rSpec===this.leaves[1].front && e>.022));
      if(leafIdx===(this.single?2:1))followPage(seal,this.leafGeo);
      else if(seal.visible){
        seal.position.set(.15,(-.5+4/22)*BK.Hp,this.zTop(.15,hR)+.00018);
        seal.rotation.set(0,.018,0);
      }
    }

    this.binding?.set(this.strap)

    if (force) this.emit();
  }
  hR = 0; hL = 0;
  private setTex(m: THREE.MeshStandardMaterial, t: THREE.CanvasTexture, key: string) {
    if (m.map===t) return;
    m.userData.k = key;
    m.map = t; m.needsUpdate = false;

  }

  /** deform the turning leaf: angle field φ(σ) integrated along the page with lead/trail bend */
  private bendLeaf(p: number, cornerY: number, hR0: number, hL0: number, peek: boolean) {
    const { Wp, Hp } = BK, zA = this.Ttot / 2;
    const royal=true;
    const NX = royal?60:30, NY = royal?22:6;
    const P = this.leafGeo.attributes.position as THREE.BufferAttribute, U = this.leafGeo.attributes.uv as THREE.BufferAttribute, C = this.leafGeo.attributes.color as THREE.BufferAttribute;
    const theta = Math.PI * p;
    if(royal){
      // Integrate a unit-length tangent down each row. The grabbed corner
      // leads the opposite corner, with a broad bend near the gutter.
      const free=Math.sin(theta), dx=Wp/NX;
      const endR=1-smooth(p/.23),endL=1-smooth((1-p)/.23);
      for(let i=0;i<=NX;i++){
        const t=(i-.5)/NX, x=(i/NX)*Wp;
        this.leafRest[i]=endR*(this.zTop(x,hR0)-zA)+endL*(this.zTop(x,hL0)-zA);
        this.leafCurl[i]=.16*Math.sin(4*t+theta);
      }
      for(let j=0;j<=NY;j++){
        const v=j/NY;
        let x=0,z=zA;
        for(let i=0;i<=NX;i++){
          const t=(i-.5)/NX;
          if(i){
            const phi=theta+free*(.94*(.45-t)+.53*cornerY*(v-.5)*t+this.leafCurl[i]);
            x+=dx*Math.cos(phi);z+=dx*Math.sin(phi);
          }
          P.setXYZ(j*(NX+1)+i,x,(v-.5)*Hp,z+this.leafRest[i]+.00042);
        }
      }
      P.needsUpdate=true;
      this.leafGeo.computeVertexNormals();this.leafGeo.computeBoundingSphere();this.leafAngle=theta;
      // Two separate oriented skins. A coplanar BackSide mesh exported to
      // glTF otherwise obscures the recto in a two-sided ray tracer.
      const verso=(this.leafMesh.children[1] as THREE.Mesh).geometry;
      const N=this.leafGeo.attributes.normal,B=verso.attributes;
      for(let k=0;k<P.count;k++){
        const d=.00014;
        B.position.setXYZ(k,P.getX(k)-d*N.getX(k),P.getY(k)-d*N.getY(k),P.getZ(k)-d*N.getZ(k));

      }
      B.position.needsUpdate=true;
      verso.computeVertexNormals();verso.computeBoundingSphere();
      return;
    }
    const kappa = (peek ? 0.5 : 0.62) * Math.sin(2 * Math.PI * p) * (this.paperStiff());
    const w0 = 1 - smooth(p / 0.2), w1 = smooth((p - 0.8) / 0.2);
    const flutter = Math.sin(p * 40) * 0.01 * Math.sin(Math.PI * p);
    const xs: number[] = [0], zs: number[] = [zA];
    for (let i = 1; i <= NX; i++) {
      const s = ((i - 0.5) / NX);
      const phi = clamp(theta + kappa * Math.pow(s, 1.4) + flutter * s, -0.05, Math.PI + 0.05);
      xs.push(xs[i - 1] + Math.cos(phi) * (Wp / NX)); zs.push(zs[i - 1] + Math.sin(phi) * (Wp / NX));
    }
    for (let j = 0; j <= NY; j++) {
      const v = j / NY, y = (v - 0.5) * Hp;
      const lift = cornerY * (y / Hp) * 0.5 * Math.sin(Math.PI * Math.min(1, p * 1.2)) * 0.35; // diagonal curl at the grabbed corner
      for (let i = 0; i <= NX; i++) {
        const s = i / NX, x = s * Wp;
        const k = j * (NX + 1) + i;
        const jit = i === NX ? (pfbm(y * 8 + 1, 3, 8, 8, 7, 2) - 0.5) * 0.004 : 0;
        const edgeFall = 1 - 0.002 * Math.sin(y * 60);
        let px = xs[i] * edgeFall + jit * Math.cos(theta);
        let pz = zs[i] + jit * Math.sin(theta) + lift * s * s;
        // blend to the resting surfaces so the leaf lies on the stacks at both ends
        const zR = this.zTop(x, hR0), zL = this.zTop(x, hL0);
        pz += w0 * (zR - zA) + w1 * (zL - zA);
        P.setXYZ(k, px, y, pz + 0.0004);
        U.setXY(k, s, v);
        const sh = 1 - 0.38 * Math.exp(-x / 0.02) - 0.1 * Math.sin(Math.PI * p) * (1 - s) * 0.5;
        C.setXYZ(k, sh, sh, sh);
      }
    }
    P.needsUpdate = true; U.needsUpdate = true; C.needsUpdate = true;
    this.leafGeo.computeVertexNormals(); this.leafGeo.computeBoundingSphere();
    this.leafAngle = theta;
  }
  leafAngle = 0;
  private paperStiff() { return this.arch.worldIdx === 2 ? 0.8 : this.arch.worldIdx === 3 ? 0.9 : 1.05; } // royal vellum stiffer · research sheets stiff · journal & letters softer

  /* ───────────────────────── view model for the HTML reader ───────────────────────── */
  private quadRect(side: "left" | "right", z: number): Rect {
    const { Wp, Hp } = BK;
    const s = side === "right" ? 1 : -1;
    this.group.updateMatrixWorld(true);
    const pts = [[0, Hp / 2], [Wp, Hp / 2], [Wp, -Hp / 2], [0, -Hp / 2]].map(([x, y]) => this.project(this.inner.localToWorld(new THREE.Vector3(s * x, y, z))));
    // order for left page: fore-edge at left → (x=-Wp) first
    const q = side === "right" ? pts : [pts[1], pts[0], pts[3], pts[2]];
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const w = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2, h = (dist(q[0], q[3]) + dist(q[1], q[2])) / 2;
    return { x: q[0].x, y: q[0].y, w, h, m: homography(q, w, h) };
  }

  view(): BookView {
    const { t, N } = this;
    const left = t >= 1 ? this.leaves[t - 1].back : null;
    const right = t < N ? this.leaves[t].front : null;
    const zr = this.hR || 0, zl = this.hL || 0;
    const rr = this.arch ? this.quadRect("right", zr) : { x: 0, y: 0, w: 1, h: 1 };
    const rl = this.arch && !this.single && t >= 1 ? this.quadRect("left", t === 1 ? 0 : zl) : null;
    return { t, N, single: this.single, busy: this.busy, state: this.state, left: this.single ? null : left, right, rects: { left: rl, right: rr }, cover: t === 0, open: t >= 1 };
  }

  /* ───────────────────────── page-turn control (ported state machine) ───────────────────────── */
  start() { this.visible = true; }
  relayout() { this.refresh(true); }
  stop() { this.visible = false; this.snd?.cancel();this.snd=null;this.chain++;this.turning?.done?.();this.turning = null; }
  next() { if(this.t>=this.N-(this.single?1:0))return;return this.turnStep(true, 0.95); }
  prev() { if(this.t<=1)return;return this.turnStep(false, 0.95); }
  private setState(s: PageState) { if (this.state !== s) { this.state = s; this.emit(); } }

  turnStep(fwd: boolean, dur: number): Promise<void> {
    return new Promise((res) => {
      if (this.turning) return res();
      this.peek=this.peekTarget=0;
      if (fwd ? this.t >= this.N : this.t <= 0) return res();
      const leaf = fwd ? this.t : this.t - 1;
      if (this.reduced) { this.commit(fwd); res(); return; }
      this.snd = leaf===0?null:audio.page(fwd?.125:-.125);
      if (leaf === 0) { fwd ? audio.coverOpen() : audio.leatherMovement(); }
      this.turning = { leaf, fwd, p: fwd ? 0 : 1, mode: "anim", from: fwd ? 0 : 1, to: fwd ? 1 : 0, t0: performance.now(), dur: dur * 1000 * (leaf === 0 ? 1.25 : 1), done: res, cornerY: this.cornerY || 0.7, vel: 0, lastP: fwd ? 0 : 1, crossed: false };
      this.setState("PAGE_TURNING"); this.fire("PAGE_TURN_STARTED");
    });
  }
  async jumpTo(target: number) {
    target = clamp(Math.round(target), 0, this.N);
    const my = ++this.chain;
    if(this.turning?.mode==="drag"){this.snd?.cancel();this.snd=null;this.turning=null;this.refresh()}
    while (this.turning) await new Promise((r) => setTimeout(r, 30));
    const fwd = target > this.t; let n = Math.abs(target - this.t);
    // Skip unrendered intermediate spreads in a single synchronous step.
    // The same last three leaves still animate in order with their sounds.
    if(my!==this.chain)return;
    if(n>3){this.t += (fwd?1:-1)*(n-3); n=3;}
    this.refresh(); this.emit();
    while (n > 0 && my === this.chain) { await this.turnStep(fwd, 0.4); n--; }
  }
  private commit(fwd: boolean, silent = false) {
    this.t = clamp(this.t + (fwd ? 1 : -1), 0, this.N);
    if (!silent) this.fire("PAGE_TURN_COMPLETED");
    this.refresh(); this.emit();
  }

  /** called every frame by the stage */
  update(dt: number, now: number) {
    if (!this.arch) return;
    const tr = this.turning;
    if (!tr) {
      const pk = this.peek;
      this.peek += (this.peekTarget - this.peek) * (1 - Math.exp(-dt * 10));
      if (this.state === "PAGE_SETTLING") { this.settleT -= dt; if (this.settleT <= 0) { this.setState("PAGE_COMPLETE"); this.setState("PAGE_IDLE"); } }
      if (Math.abs(this.peek - pk) > 1e-4 || this.peek > 0.004) this.refresh();
      return;
    }
    if (tr.mode === "anim") {
      const u = clamp((now - tr.t0) / tr.dur);
      const e = u < 0.5 ? 2 * u * u * (1 + 0.6 * (1 - 2 * u)) : 1 - Math.pow(-2 * u + 2, 2.4) / 2;
      tr.p = tr.from + (tr.to - tr.from) * clamp(e);
      this.audioPage(tr, dt);
      if (u >= 1) this.finishTurn(tr, tr.to === (tr.fwd ? 1 : 0));
    } else if (tr.mode === "release") {
      const k = 1 - Math.exp(-dt * (9 + Math.abs(tr.vel) * 2));
      tr.p += (tr.to - tr.p) * k + Math.sign(tr.to - tr.p) * dt * 0.35;
      if ((tr.to - tr.p) * (tr.to === 1 ? 1 : -1) <= 0.004) { tr.p = tr.to; this.finishTurn(tr, tr.to === (tr.fwd ? 1 : 0)); } else this.audioPage(tr, dt);
    } else this.audioPage(tr, dt);
    if (this.turning) {
      if(tr.p>.42&&tr.p<.58)this.setState("PAGE_CROSSING_SPINE")
      else if(tr.mode!=="drag")this.setState((tr.fwd?tr.p:1-tr.p)<.08?"PAGE_LIFTING":"PAGE_TURNING")
      else if(this.state==="PAGE_CROSSING_SPINE")this.setState("PAGE_DRAGGING")
      this.refresh()
    }
  }
  private audioPage(tr: Turning, dt: number) {
    const dp = (tr.p - tr.lastP) / Math.max(dt, 0.001); tr.lastP = tr.p; tr.vel = dp;
    this.snd?.friction(Math.min(1, Math.abs(dp) * 0.7));
    const crossed = tr.fwd ? tr.p > 0.5 : tr.p < 0.5;
    if(crossed&&!tr.crossed&&tr.mode!=="drag"&&tr.to===(tr.fwd?1:0)){
      tr.crossed=true
      const speed=Math.min(1,Math.abs(dp)*.36)
      if(tr.leaf===0)audio.flexCover(speed,tr.fwd)
      else {
        this.snd?.flip(speed)
        if(this.impression&&tr.leaf===(this.single?2:1))audio.sealTouch()
      }
    }
  }
  private finishTurn(tr: Turning, completed: boolean) {
    const landedFar = tr.to === (tr.fwd ? 1 : 0);
    this.turning = null;
    if (landedFar && completed) { if(!tr.crossed)this.snd?.flip(.36); this.commit(tr.fwd); this.snd?.settle(Math.min(1,.39+Math.abs(tr.vel)*.17)); this.setState("PAGE_SETTLING"); this.settleT = 0.18; }
    else { this.snd?.cancel(); this.refresh(); this.emit(); this.setState("PAGE_IDLE"); }
    this.snd = null; tr.done?.();
  }

  /* ───────────────────────── pointer interaction ───────────────────────── */
  private zone(x: number, y: number): "r" | "l" | null {
    if (this.t === 0) return null;
    const { Wp, Hp } = BK; const corner = Math.abs(y) > Hp * 0.4;
    if (Math.abs(y) > Hp / 2 + 0.01) return null;
    const u = x / Wp;
    if (this.t < this.N-(this.single?1:0) && u > 0 && u < 1.06 && (u > 0.86 || (u > 0.6 && corner))) return "r";
    if (!this.single && this.t > 1 && u < 0 && u > -1.06 && (u < -0.86 || (u < -0.6 && corner))) return "l";
    return null;
  }
  pointerDown(e: PointerEvent) {
    if(this.editing)return false;
    if (!this.visible || this.busy || this.reduced) return false;
    const p = this.rayTo(e); if (!p) return false;
    const z = this.zone(p.x, p.y); if (!z) return false;
    const fwd = z === "r"; if (!fwd && this.t <= 1) return false;
    const leaf = fwd ? this.t : this.t - 1;
    this.pointerId = e.pointerId; this.canvas?.setPointerCapture?.(e.pointerId);
    this.snd = audio.page(0); this.peekTarget = 0; this.peek = 0;
    this.cornerY = clamp(p.y / (BK.Hp / 2), -1, 1);
    this.turning = { leaf, fwd, p: fwd ? 0.04 : 0.96, mode: "drag", from: 0, to: 0, t0: 0, dur: 0, cornerY: this.cornerY, vel: 0, lastP: fwd ? 0.04 : 0.96, crossed: false };
    this.setState("PAGE_LIFTING"); this.fire("PAGE_TURN_STARTED"); this.refresh();
    return true;
  }
  pointerMove(e: PointerEvent) {
    if (!this.visible||this.editing) return;
    const p = this.rayTo(e); const tr = this.turning;
    if (tr && tr.mode === "drag" && e.pointerId === this.pointerId) {
      if (!p) return;
      const u = clamp(p.x / BK.Wp, -1, 1);
      tr.p += (clamp(Math.acos(u) / Math.PI, 0.02, 0.98) - tr.p) * 0.55;
      tr.cornerY = clamp(p.y / (BK.Hp / 2), -1, 1);
      if (this.state === "PAGE_LIFTING") this.setState("PAGE_DRAGGING");
      if (tr.p > 0.12 && tr.p < 0.9 && this.state === "PAGE_DRAGGING") this.setState("PAGE_CURLING");
      return;
    }
    if (this.busy || this.reduced || !p) { if (this.canvas) this.canvas.style.cursor = "default"; return; }
    const z = this.zone(p.x, p.y);
    if (z) { if (this.state === "PAGE_IDLE") this.setState("PAGE_CORNER_HOVER"); this.peekTarget = z === "r" ? 0.05 : 0; this.cornerY = clamp(p.y / (BK.Hp / 2), -1, 1); if (this.canvas) this.canvas.style.cursor = "grab"; }
    else { if (this.state === "PAGE_CORNER_HOVER") this.setState("PAGE_IDLE"); this.peekTarget = 0; if (this.canvas) this.canvas.style.cursor = "default"; }
  }
  pointerUp(e: PointerEvent) {
    const tr = this.turning;
    if (!tr || tr.mode !== "drag" || e.pointerId !== this.pointerId) return;
    this.canvas?.releasePointerCapture?.(e.pointerId); this.pointerId = -1;
    const prog = tr.fwd ? tr.p : 1 - tr.p, velDir = tr.fwd ? tr.vel : -tr.vel;
    const complete = e.type!=="pointercancel" && (prog > 0.32 || (velDir > 1.2&&prog>.12));
    tr.mode = "release"; tr.to = complete ? (tr.fwd ? 1 : 0) : tr.fwd ? 0 : 1;
    this.setState("PAGE_TURNING");
  }
  pointerLeave() { this.peekTarget = 0; if (this.state === "PAGE_CORNER_HOVER") this.setState("PAGE_IDLE"); }
}

/** CSS matrix3d that maps a w×h box (origin top-left) onto a projected quad (tl,tr,br,bl) */
function homography(q: { x: number; y: number }[], w: number, h: number): string {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  let a: number, b: number, c: number, d: number, e: number, f: number, g = 0, hh = 0;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = p1.x - p0.x; b = p3.x - p0.x; c = p0.x; d = p1.y - p0.y; e = p3.y - p0.y; f = p0.y; }
  else {
    const den = dx1 * dy2 - dy1 * dx2;
    g = (dx3 * dy2 - dy3 * dx2) / den; hh = (dx1 * dy3 - dy1 * dx3) / den;
    a = p1.x - p0.x + g * p1.x; b = p3.x - p0.x + hh * p3.x; c = p0.x; d = p1.y - p0.y + g * p1.y; e = p3.y - p0.y + hh * p3.y; f = p0.y;
  }
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${c},${f},0,1)`;
}
export { pbr };
