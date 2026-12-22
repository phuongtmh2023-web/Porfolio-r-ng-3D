import {BodyDepth} from './bodyDepth'
import {occlusionPass} from './visibility'
import {prepareGems,refractionTile} from './refraction'
import {PersistentHeroAssetManager} from "./heroes"
import {Optics} from "./optics"
/**
 * V18 · STAGE — renderer, physical lighting, environment, shadows, camera, depth-tested 3-D smoke.
 * The WebGL canvas is transparent: the approved world painting stays as the backdrop,
 * the real 3-D chest + manuscript are rendered on top of it with proper shadows onto the deck.
 */
import * as THREE from "three";
import { Chest3D, CHEST_STYLES } from "./chest";
import { Book3D } from "./book";
import { makePuff } from "./materials";

type Quality = "ultra" | "high" | "balanced" | "mobile" | "performance";

/* ───────────── SMOKE ───────────── */
const SMOKE_VS = /* glsl */ `
attribute float aSize; attribute float aAlpha; attribute float aRot; attribute float aGlow;
uniform float uScale;
varying float vA; varying vec2 vRot; varying float vGlow;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / max(0.05, -mv.z);
  vA = aAlpha; vRot = vec2(cos(aRot),sin(aRot)); vGlow = aGlow;
}`;
const SMOKE_FS = /* glsl */ `
uniform sampler2D uTex; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uGlowCol; uniform float uGlowAmt;
varying float vA; varying vec2 vRot; varying float vGlow;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float cs = vRot.x, sn = vRot.y;
  vec2 uv = vec2(c.x*cs - c.y*sn, c.x*sn + c.y*cs) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec4 t = texture2D(uTex, uv);
  float a = t.a * vA;
  if (a < 0.004) discard;
  vec3 col = mix(uShade, uLit, t.r);
  col += uGlowCol * uGlowAmt * vGlow * (0.35 + 0.65 * t.r);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Smoke3D {
  readonly max: number;
  points: THREE.Points;
  private pos: Float32Array; private vel: Float32Array;
  private age: Float32Array; private life: Float32Array; private s0: Float32Array; private s1: Float32Array; private rot: Float32Array; private rotV: Float32Array; private seed: Float32Array; private peak: Float32Array;
  private head = 0;
  private geo = new THREE.BufferGeometry();
  private aPos: Float32Array; private aSize: Float32Array; private aAlpha: Float32Array; private aRot: Float32Array; private aGlow: Float32Array;
  private mat: THREE.ShaderMaterial;
  private time = 0;
  private pending = false;
  private readonly order: number[] = [];
  private readonly distance: Float64Array;
  private readonly byDepth = (a:number,b:number) => this.distance[b]-this.distance[a];
  glow = 0; wind = new THREE.Vector3(0.07, 0.02, -0.03);
  alive = 0;
  constructor(max = 420) {
    this.max = max;
    const N = max;
    this.distance = new Float64Array(N);
    this.geo.setDrawRange(0, 0);
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3);
    this.age = new Float32Array(N).fill(1e9); this.life = new Float32Array(N).fill(1); this.s0 = new Float32Array(N); this.s1 = new Float32Array(N); this.rot = new Float32Array(N); this.rotV = new Float32Array(N); this.seed = new Float32Array(N); this.peak = new Float32Array(N);
    this.aPos = new Float32Array(N * 3); this.aSize = new Float32Array(N); this.aAlpha = new Float32Array(N); this.aRot = new Float32Array(N); this.aGlow = new Float32Array(N);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.aPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.aAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aRot", new THREE.BufferAttribute(this.aRot, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aGlow", new THREE.BufferAttribute(this.aGlow, 1).setUsage(THREE.DynamicDrawUsage));
    const tex = new THREE.CanvasTexture(makePuff(128, 3)); tex.colorSpace = THREE.NoColorSpace;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, transparent: true, depthWrite: false, depthTest: true,
      uniforms: { uTex: { value: tex }, uScale: { value: 800 }, uLit: { value: new THREE.Color(1, 0.85, 0.65) }, uShade: { value: new THREE.Color(0.3, 0.3, 0.34) }, uGlowCol: { value: new THREE.Color(1, 0.7, 0.4) }, uGlowAmt: { value: 0 } },
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 10;
  }
  tint(lit: THREE.ColorRepresentation, shade: THREE.ColorRepresentation, glow: THREE.ColorRepresentation) {
    (this.mat.uniforms.uLit.value as THREE.Color).set(lit).convertSRGBToLinear();
    (this.mat.uniforms.uShade.value as THREE.Color).set(shade).convertSRGBToLinear();
    (this.mat.uniforms.uGlowCol.value as THREE.Color).set(glow).convertSRGBToLinear();
  }
  clear() { this.age.fill(1e9); this.alive = 0; this.pending = false; this.geo.setDrawRange(0,0); }
  /** emit one puff at world position p moving mostly upward */
  emit(p: THREE.Vector3, up: number, spread: number, size: number, life: number, alpha: number) {
    this.pending = true;
    const i = this.head; this.head = (this.head + 1) % this.max;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    const a = Math.random() * 6.283, r = Math.random() * spread;
    this.vel[i * 3] = Math.cos(a) * r; this.vel[i * 3 + 1] = up * (0.6 + Math.random() * 0.8); this.vel[i * 3 + 2] = Math.sin(a) * r;
    this.age[i] = 0; this.life[i] = life * (0.7 + Math.random() * 0.6);
    this.s0[i] = size * (0.5 + Math.random() * 0.5); this.s1[i] = size * (2.2 + Math.random() * 1.6);
    this.rot[i] = Math.random() * 6.283; this.rotV[i] = (Math.random() - 0.5) * 0.7; this.seed[i] = Math.random() * 10; this.peak[i] = alpha * (0.7 + Math.random() * 0.5);
  }
  update(dt: number, camera: THREE.Camera, viewH: number) {
    this.time += dt;
    if (!this.pending && !this.alive) { this.points.visible = false; return; }
    this.pending = false;
    const t = this.time;
    const dragK = Math.exp(-1.1 * dt);
    const list = this.order;
    list.length = 0;
    const cp = camera.position;
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] > this.life[i]) continue;
      this.age[i] += dt;
      if (this.age[i] > this.life[i]) continue;
      const k = i * 3, u = this.age[i] / this.life[i], sd = this.seed[i];
      const px = this.pos[k], py = this.pos[k + 1], pz = this.pos[k + 2];
      // curl-like swirl + buoyancy + wind; the plume expands and slows as it cools
      const sx = Math.sin(py * 3.3 + t * 0.9 + sd) + Math.cos(pz * 2.9 - t * 0.6 + sd * 2);
      const sz = Math.cos(px * 3.1 - t * 0.8 + sd * 1.7) + Math.sin(py * 2.6 + t * 0.7);
      const sy = Math.sin(px * 2.2 + pz * 2.4 + t * 0.5 + sd) * 0.5;
      this.vel[k] = (this.vel[k] + (sx * 0.16 + this.wind.x) * dt) * dragK;
      this.vel[k + 1] = (this.vel[k + 1] + (sy * 0.1 + 0.14 * (1 - u) + this.wind.y) * dt) * dragK;
      this.vel[k + 2] = (this.vel[k + 2] + (sz * 0.16 + this.wind.z) * dt) * dragK;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      this.rot[i] += this.rotV[i] * dt;
      this.distance[i] = (px - cp.x) ** 2 + (py - cp.y) ** 2 + (pz - cp.z) ** 2;
      list.push(i);
    }
    list.sort(this.byDepth);
    this.alive = list.length;
    this.geo.setDrawRange(0,this.alive);
    this.points.visible = this.alive > 0;
    if (!this.alive) return;
    const fade = (u: number) => Math.min(1, u / 0.12) * Math.pow(1 - u, 1.5);
    for (let n = 0; n < this.alive; n++) {
      const i = list[n], u = this.age[i] / this.life[i], e = 1 - Math.pow(1 - u, 2);
      this.aPos[n * 3] = this.pos[i * 3]; this.aPos[n * 3 + 1] = this.pos[i * 3 + 1]; this.aPos[n * 3 + 2] = this.pos[i * 3 + 2];
      this.aSize[n] = this.s0[i] + (this.s1[i] - this.s0[i]) * e;
      this.aAlpha[n] = this.peak[i] * fade(u);
      this.aRot[n] = this.rot[i];
      this.aGlow[n] = Math.max(0, 1 - u * 1.6);
    }
    this.mat.uniforms.uGlowAmt.value = this.glow;
    this.mat.uniforms.uScale.value = viewH / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
    for (const key in this.geo.attributes) {
      const a = this.geo.attributes[key] as THREE.BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.alive * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/* ───────────── STAGE ───────────── */
const PALETTES = [
  { top: "#697789", hor: "#f8e3c6", gnd: "#4d4034", key: "#ffc98a", fill: "#8aa0b8", rim: "#7ea2c9" },
  { top: "#697865", hor: "#e4e7c9", gnd: "#3d3830", key: "#e8f2c8", fill: "#7fa890", rim: "#9fd6c0" },
  { top: "#b0b0b6", hor: "#fef4e7", gnd: "#443e3b", key: "#fff2df", fill: "#cfd8eb", rim: "#ffebce" },
  { top: "#778194", hor: "#f4c6a2", gnd: "#4a3331", key: "#ff9a70", fill: "#7a4444", rim: "#ff5a30" },
  { top: "#1c2742", hor: "#a6c0f0", gnd: "#090d16", key: "#bcd2ff", fill: "#6c84b8", rim: "#9db8f0" },
];

function TLighting(){
 let chunk=THREE.ShaderChunk.lights_fragment_begin
 if(chunk.includes('if ( any(greaterThan(pointLight.color'))return
 // A back-facing light contributes zero to a metallic-roughness BRDF.
 // Clearcoat has a second normal and must be evaluated independently.
 for(const light of ['directionalLight','pointLight']){
   const i=chunk.indexOf('Info( '+light+', geometryPosition, directLight );')
   const j=chunk.indexOf('Info( '+light+', directLight );')
   const k=Math.max(i,j)
   if(k<0)continue
   const a=chunk.indexOf(';',k)+1,b=chunk.indexOf(';',chunk.indexOf('RE_Direct( directLight,',a))+1
   if(a<=0||b<=a)continue
   const test='\n#if defined(STANDARD) && !defined(USE_CLEARCOAT) && !defined(USE_SHEEN)\nif(dot(geometryNormal,directLight.direction)>0.0 && any(greaterThan(directLight.color,vec3(0.0))))\n#endif\n{\n'
   chunk=chunk.slice(0,a)+test+chunk.slice(a,b)+'\n}\n'+chunk.slice(b)
 }
 const start=chunk.indexOf('getPointLightInfo( pointLight,')
 const end=chunk.indexOf('}',chunk.indexOf('RE_Direct( directLight,',start))+1
 if(start<0||end<=start)return
 return chunk.slice(0,start)+'if ( any(greaterThan(pointLight.color,vec3(0.0))) ) { '+chunk.slice(start,end)+' }'+chunk.slice(end)
}

export class Stage3D {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(26, 1, 0.05, 40);
  key = new THREE.DirectionalLight(0xffffff, 3);
  fill = new THREE.HemisphereLight(0xffffff, 0x221a12, 0.5);
  rim = new THREE.DirectionalLight(0xffffff, 1.6);
  read = new THREE.DirectionalLight(0xfff0d8, 0);
  readFill = new THREE.AmbientLight(0xfff0dc, 0);
  book = new Book3D();
  optics:Optics;
  smoke = new Smoke3D(460);
  chest: Chest3D | null = null;
  readonly heroes=new PersistentHeroAssetManager(this)
  private deckBlend = { value: 0 };
  private depth={value:.217};
  private shoePose = {value: new THREE.Vector2()};
  private ground!: THREE.Mesh; private blob!: THREE.Mesh;
  private envCache = new Map<number, THREE.Texture>();
  private pmrem: THREE.PMREMGenerator;
  private readonly bodyDepth:BodyDepth
  private readonly canopyDepth:BodyDepth
  private previousAngle=-1
  private readonly prepass:ReturnType<typeof occlusionPass>;
  quality: Quality = "high";
  world = 0;
  // camera rig
  cam = { az: 0.0, el: 0.24, dist: 3.5, tx: 0, ty: 0.28, tz: 0, ox: 0, oy: 0 };
  vw = 1; vh = 1;
  envIntensity = 1;

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
    // A zero-intensity lamp must not require either a second material
    // program or the cubemap lookup on every fragment.
    this.bodyDepth=new BodyDepth(this.renderer,this.key)
    this.canopyDepth=new BodyDepth(this.renderer,this.key,3)
    this.scene.userData.bodyDepth=this.bodyDepth.draw
    this.prepass=occlusionPass(this.renderer)
    this.scene.userData.occlusion=this.prepass
    const light=TLighting()
    if(light)THREE.ShaderChunk.lights_fragment_begin=light
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;this.renderer.shadowMap.autoUpdate=false; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.add(this.key, this.key.target, this.fill, this.rim, this.rim.target, this.read, this.read.target, this.readFill, this.smoke.points);
    this.key.position.set(-2.2, 3.2, 2.6); this.key.target.position.set(0, 0.2, 0);
    this.key.castShadow = true;
    const sc = this.key.shadow.camera; sc.left = -1.3; sc.right = 1.3; sc.top = 1.3; sc.bottom = -1.3; sc.near = 0.5; sc.far = 9;
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.012; this.key.shadow.radius = 4;
    this.rim.position.set(2.5, 1.6, -3); this.rim.target.position.set(0, 0.3, 0);
    this.read.position.set(-0.6, 0.9, 1.6);
    // deck shadow catcher + soft contact occlusion
    const gm = new THREE.ShadowMaterial({ opacity: 0.6 });
    // the deck only receives the SUN's shadow — the chest's interior point light must not paint the deck
    gm.onBeforeCompile = (sh) => {
      sh.uniforms.deckBlend=this.deckBlend;sh.uniforms.halfDepth=this.depth;
      sh.uniforms.shoePose=this.shoePose;
      sh.vertexShader="varying vec2 vDeck;\n"+sh.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvDeck=(modelMatrix * vec4(position,1.)).xz;");
      sh.fragmentShader="uniform float halfDepth; uniform float deckBlend; uniform vec2 shoePose; varying vec2 vDeck;\n"+sh.fragmentShader.replace("#include <shadowmask_pars_fragment>", THREE.ShaderChunk.shadowmask_pars_fragment.split("NUM_POINT_LIGHT_SHADOWS > 0").join("0 > 0"))
        .replace("#include <tonemapping_fragment>",`
          // Four square shoes and the sill block part of the diffuse sky.
          // Reference their dimensions in object space so contact follows the shake.
          vec2 local=vDeck-vec2(shoePose.x,0.);
          vec2 d=max(abs(local)-vec2(.484,halfDepth),vec2(0.));
          float footDistance=length(max(abs(abs(local)-vec2(.458,halfDepth-.0215))-vec2(.0585,.0635),vec2(0.)));
          float lift=max(0.,.458*shoePose.y*sign(local.x));
          float footAO=.92*exp(-footDistance/.012-lift/.006);
          float sillAO=.48*exp(-length(d)/.034);
          float contact=opacity*max(footAO,sillAO);
          float projection=gl_FragColor.a*(1.-smoothstep(.0,.145,length(d)));
          gl_FragColor.a=mix(gl_FragColor.a,projection+(1.-projection)*contact,deckBlend);
          #include <tonemapping_fragment>`);
    };
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.35), gm);
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.z = 0.22; this.ground.receiveShadow = true; this.scene.add(this.ground);
    const bc = document.createElement("canvas"); bc.width = bc.height = 128; const g = bc.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62); gr.addColorStop(0, "rgba(0,0,0,0.85)"); gr.addColorStop(0.55, "rgba(0,0,0,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.05), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false, opacity: 0.85 }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.002; this.scene.add(this.blob);
    this.scene.add(this.book.group);
    this.book.project = (v) => this.project(v);
    this.book.rayTo = (e) => this.rayToBook(e);
    this.book.canvas = canvas;this.optics=new Optics(this);
  }

  private configured?:Quality
  private pixelScale(q:Quality){
    const cap=q==='ultra'?2:q==='high'?1.5:q==='balanced'?1.25:1
    const native=Math.min(1.5,Math.max(1,1920/innerWidth,1080/innerHeight))
    return Math.min(Math.max(window.devicePixelRatio||1,native),cap,Math.sqrt(6500000/(innerWidth*innerHeight)))
  }
  setQuality(q: Quality) {
    if(this.configured===q&&this.vw===innerWidth&&this.vh===innerHeight)return
    this.configured=q
    this.quality=q
    // At mobile resolution the extra opaque depth submission was drawing
    // 70k–607k triangles twice, with the same RGBA output in all five views.
    // The normal opaque pass still writes depth, including while the lid moves.
    this.scene.userData.occlusion=q==='mobile'?undefined:this.prepass
    this.renderer.setPixelRatio(this.pixelScale(q))
    const sm=Math.min(this.renderer.capabilities.maxTextureSize,q==="ultra"?4096:q==="high"?2048:q==="mobile"?768:1024);
    this.key.shadow.mapSize.set(sm, sm);
    this.key.shadow.map?.dispose(); this.key.shadow.map = null;
  }

  private env(world: number) {
    let t = this.envCache.get(world);
    if (t) return t;
    const P = PALETTES[world];
    const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, P.top); gr.addColorStop(0.46, P.hor); gr.addColorStop(0.52, "#3a2e22"); gr.addColorStop(1, P.gnd);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    // low sun / lamp glow (reflections on metal)
    for (const [x, y, r, a] of [[120, 118, 90, 0.95], [380, 100, 60, 0.35], [250, 70, 140, 0.25]] as const) {
      const sg = g.createRadialGradient(x, y, 2, x, y, r); sg.addColorStop(0, `rgba(255,236,200,${a})`); sg.addColorStop(1, "rgba(255,200,140,0)"); g.fillStyle = sg; g.fillRect(0, 0, 512, 256);
    }
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
    t = this.pmrem.fromEquirectangular(tex).texture; tex.dispose();
    this.envCache.set(world, t);
    return t;
  }

  setWorld(world: number) {
    this.world = world;
    const P = PALETTES[world];
    this.scene.environment = this.env(world);
    this.deckBlend.value=1;
    this.ground.scale.set(.55,.78,1);
    this.ground.position.z=0;
    this.scene.environmentIntensity = world===2 ? 1.13 : .97;
    this.key.shadow.bias=-.000065;
    this.key.shadow.normalBias=.0012;
    this.key.shadow.radius=world===2?3.5:4;
    this.key.color.set(P.key); this.key.intensity = 3.4;
    this.fill.color.set(P.fill); this.fill.groundColor.set("#1a130c"); this.fill.intensity = 1.03;
    this.rim.color.set(P.rim); this.rim.intensity = 1.8;
    if(world===2){
      this.fill.intensity=.91;this.key.intensity=2.82;this.rim.intensity=1.15;
      this.key.color.set('#fff9f3');this.rim.color.set('#fffbef');
      this.fill.groundColor.set("#8c8276");
    }
    if(world!==2){
      this.key.color.lerp(new THREE.Color(0xfffbf5),.72);
      this.fill.groundColor.set(0x988a7b);
      this.fill.color.lerp(new THREE.Color(0xdadfed),.68);
      this.scene.environmentIntensity=world===3?1.36:1.17;
      this.key.intensity=world===3?3.9:3.13;
    }
    this.smoke.tint(P.key, "#5d5d68", CHEST_STYLES[world].glow);
  }

  prepareEnvironment(i:number){return this.env(i)}
  releaseEnvironment(i:number){
    this.envCache.get(i)?.dispose();this.envCache.delete(i)
  }
  restoreContext(){
    this.envCache.forEach(t=>t.dispose());this.envCache.clear()
    this.bodyDepth.reset(this.chest?.body)
    this.canopyDepth.reset()
    this.previousAngle=-1
    this.configured=undefined;this.shadowPose=''
    this.pmrem.dispose()
    this.pmrem=new THREE.PMREMGenerator(this.renderer)
  }
  getChest(i:number){return this.heroes.get(i)}
  useChest(world:number){
    const next=this.getChest(world)
    if(this.chest!==next){
      if(this.chest)this.scene.remove(this.chest.root)
      this.chest=next
      this.bodyDepth.reset(next.body)
      this.canopyDepth.reset()
      this.previousAngle=-1
      this.scene.userData.refractionTile=refractionTile;prepareGems(next.root)
      this.configureInterior(next)
      next.innerLight.visible=true;next.innerLight.shadow.autoUpdate=false
      next.innerLight.shadow.needsUpdate=true
      this.scene.add(next.root)
    }
    // A rebuilt manuscript must also cast into the interior light's cube.
    this.book.group.traverse(o=>{if(o instanceof THREE.Mesh)o.layers.enable(1)})
    this.setWorld(world)
  }

  resize() {
    const scale=this.pixelScale(this.quality)
    if(this.renderer.getPixelRatio()!==scale)this.renderer.setPixelRatio(scale)
    this.vw = window.innerWidth; this.vh = window.innerHeight;
    if(this.canvas.width!==Math.floor(this.vw*this.renderer.getPixelRatio())||this.canvas.height!==Math.floor(this.vh*this.renderer.getPixelRatio()))this.renderer.setSize(this.vw, this.vh, false);
    this.canvas.style.width = this.vw + "px"; this.canvas.style.height = this.vh + "px";
    this.camera.aspect = this.vw / this.vh;
    this.applyCamera();
  }

  /** place the camera so the closed chest covers exactly the hero rectangle of the carousel */
  heroDist(rectW: number) { return this.vh / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * rectW); }
  setHeroOffset(r: { left: number; top: number; width: number; height: number }) {
    this.cam.ox = r.left + r.width / 2 - this.vw / 2;
    this.cam.oy = r.top + r.height * 0.5 - this.vh / 2;
  }
  applyCamera() {
    const c = this.cam;
    const ce = Math.cos(c.el);
    this.camera.position.set(c.tx + c.dist * Math.sin(c.az) * ce, c.ty + c.dist * Math.sin(c.el), c.tz + c.dist * Math.cos(c.az) * ce);
    this.camera.lookAt(c.tx, c.ty, c.tz);
    this.camera.aspect = this.vw / this.vh;
    this.camera.setViewOffset(this.vw, this.vh, -c.ox-(this.optics?.x||0), -c.oy-(this.optics?.y||0), this.vw, this.vh);
    this.camera.updateMatrixWorld(true);
  }
  project(v: THREE.Vector3) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.vw, y: (-p.y * 0.5 + 0.5) * this.vh };
  }
  private rc = new THREE.Raycaster();
  private rayToBook(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.rc.setFromCamera(ndc, this.camera);
    const inv = new THREE.Matrix4().copy((this.book.group.children[0] as THREE.Object3D).matrixWorld).invert();
    const z0 = Math.max(this.book.hR, this.book.hL) * 0.6;
    // direction was normalised after a scale transform → recompute with the unnormalised matrix
    const oo = this.rc.ray.origin.clone().applyMatrix4(inv), p2 = this.rc.ray.origin.clone().add(this.rc.ray.direction).applyMatrix4(inv);
    const dd = p2.sub(oo); const ss = (z0 - oo.z) / dd.z;
    return { x: oo.x + dd.x * ss, y: oo.y + dd.y * ss };
  }

  // Keep depth and opacity native to each finish at every phase.
  setChestOpacity(o:number){
    if(!this.chest)return
    this.depth.value=-this.chest.lidPivot.position.z-.028
    this.shoePose.value.set(this.chest.root.position.x,this.chest.root.rotation.z)
    this.blob.visible=false
    this.chest.root.visible=this.ground.visible=o>0
  }

  private readonly setUp=new WeakSet<THREE.Object3D>()
  // The lamp sits below the lip, behind the opaque lining. Exterior carving
  // is not a first-hit caster for this lamp. Keep the whole shell for the
  // sun and eye, including the moss, handles, recesses and ornaments.
  private configureInterior(ch:Chest3D){
    if(this.setUp.has(ch.root))return
    this.setUp.add(ch.root)
    // Three uses a non-default shadow camera mask for all six cube faces.
    // Filter the same exterior meshes before the per-face material setup.
    ch.innerLight.shadow.camera.layers.set(1)
    ch.root.traverse(o=>{if(o instanceof THREE.Mesh)o.layers.enable(1)})
    const liner=/Wine velvet|Sail canvas|Olive twill|Fire brick|Indigo velvet/
    const detail=/Moss|Fissured bark|wood carving|Subsurface magma|patina|ridges|Fire gilding|Chased brass|Burnished rims|needles|underfoil|[Ee]ngraved|Relief|[Rr]oot/
    for(const group of [ch.body,ch.lidPivot])group.traverse(mesh=>{
      if(!(mesh instanceof THREE.Mesh)||Array.isArray(mesh.material))return
      const name=mesh.name+' '+mesh.material.name
      if(liner.test(name))return
      if(!detail.test(name)&&group===ch.body)return
      mesh.layers.disable(1)
    })
  }

  private readonly anchor=new THREE.Matrix4()
  private readonly inverse=new THREE.Matrix4()
  private shadowPose=''

  private readonly chestBounds=new THREE.Box3(new THREE.Vector3(-.73,-.2,-1.04),new THREE.Vector3(.73,1.26,.59))
  private readonly closedBounds=new THREE.Box3(new THREE.Vector3(-.76,-.2,-.59),new THREE.Vector3(.76,1,.59))
  private readonly hidden:THREE.Object3D[]=[]
  private insidePose=''
  // Book geometry is deformable: Box3.setFromObject traversed every page,
  // embossing and rope mesh on each 2048px shadow update. A conservative box
  // in manuscript coordinates is stable across all page and tie animations.
  // Keep the *shadow atlas resolution* unchanged and update the group matrix
  // (not the hundreds of descendants) before projecting the bound.
  private readonly manuscriptBounds=new THREE.Box3(
    new THREE.Vector3(-.67,-.48,-.48),new THREE.Vector3(.67,.48,.48))
  private box=new THREE.Box3()
  private matrix=new THREE.Matrix4()
  private frustum=new THREE.Frustum()
  render(){
    const c=this.chest,b=this.book
    if(!c){this.renderer.render(this.scene,this.camera);return}
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse))
    // Only skip shadow casters after the whole chest and its lid have gone below the frame.
    const off=!this.frustum.intersectsBox(this.chestBounds)
    // Seat heights and scales differ per chest. The Emerald manuscript
    // rests above the old world-space threshold even with the lid shut.
    const covered=c.lidAngle===0 &&
      b.group.position.y<c.root.position.y+c.lidPivot.position.y-.025

    // Cache in the chest's coordinate system when the entire closed chest
    // shakes as one rigid piece. Reproject its depth texture with its pose.
    const socket=covered && (c.root.position.x!==0||c.root.rotation.z!==0)
    const key=[c.root.uuid,off,socket?'rigid':Math.round(c.root.position.x*2200),socket?0:Math.round(c.root.rotation.z*1500),c.lidAngle,Math.round(c.boltPart.position.x*2000),
      covered?'closed':[b.revision,...b.group.position.toArray(),...b.group.quaternion.toArray(),b.strap].join(','),this.quality].join('/')
    const lamp=c.innerLight.shadow
    const interior=[c.root.uuid,Math.round(c.lidAngle*5),Math.round(Math.min(.78,b.group.position.y)*32)].join('/')
    // Allocate a valid comparison sampler even with zero light, but omit
    // all its casters until the bulb is on. No new shader variant on reveal.
    const dark=c.innerLight.intensity===0
    if(!lamp.map || (!off && !dark && this.insidePose!==interior)){
      lamp.needsUpdate=true
      this.insidePose=dark?'':interior
    }
    const sun=this.key.shadow
    sun.autoUpdate=false
    sun.needsUpdate=!sun.map || this.shadowPose!==key
    // Keep the atlas at its selected texel density. Crop the clearing
    // region to the projected casters and receivers, with a padded PCF border.
    if(sun.map&&sun.needsUpdate){
      sun.map.scissorTest=true
      {
        if(covered)this.box.copy(this.closedBounds)
        else{
          b.group.updateWorldMatrix(true,false)
          this.box.copy(this.manuscriptBounds).applyMatrix4(b.group.matrixWorld)
          if(!off)this.box.union(this.chestBounds)
        }
        const a=this.box.applyMatrix4(sun.matrix), n=sun.map.width
        const x=Math.max(0,Math.floor(n*a.min.x)-16),y=Math.max(0,Math.floor(n*a.min.y)-16)
        sun.map.scissor.set(x,y,Math.max(1,Math.ceil(n*a.max.x)-x+16),Math.max(1,Math.ceil(n*a.max.y)-y+16))
      }
    }
    this.renderer.shadowMap.needsUpdate=sun.needsUpdate||lamp.needsUpdate
    if(socket&&!sun.needsUpdate){
      c.root.updateWorldMatrix(true,false)
      sun.matrix.multiplyMatrices(this.anchor,this.inverse.copy(c.root.matrixWorld).invert())
    }
    this.shadowPose=key
    const bookVisible=b.group.visible,deck=this.ground.visible,interiorVisible=c.contents.visible
    if(covered){b.group.visible=false;c.contents.visible=false}
    if(off){
      this.ground.visible=false
      for(const o of c.root.children)if(o!==c.innerLight&&o.visible){this.hidden.push(o);o.visible=false}
    }
    // Once the Emerald canopy stops, its roots and leaves cast the same
    // sun shadow throughout the book lift. Keep the manuscript dynamic.
    // BodyDepth verifies every caster matrix and the projection on reuse.
    const settled=c.worldIdx===1&&!off&&c.lidAngle>1.7&&c.lidAngle===this.previousAngle&&
      c.root.position.x===0&&c.root.rotation.z===0
    if(settled&&this.scene.userData.bodyDepth!==this.canopyDepth.draw){
      this.canopyDepth.reset(c.body,c.lidPivot)
    }
    this.scene.userData.bodyDepth=settled?this.canopyDepth.draw:this.bodyDepth.draw
    this.previousAngle=c.lidAngle
    const mask=lamp.camera.layers.mask
    if(dark&&lamp.needsUpdate)lamp.camera.layers.set(31)
    const capture=socket&&sun.needsUpdate
    try{
      this.renderer.render(this.scene,this.camera)
      if(capture)this.anchor.multiplyMatrices(sun.matrix,c.root.matrixWorld)
    }
    finally{
      lamp.camera.layers.mask=mask
      for(const o of this.hidden)o.visible=true
      this.hidden.length=0
      b.group.visible=bookVisible
      c.contents.visible=interiorVisible
      this.ground.visible=deck
    }
  }

  dispose() {
    this.bodyDepth.reset();this.canopyDepth.reset()
    this.prepass.dispose()
    this.envCache.forEach(t=>t.dispose());this.pmrem.dispose();this.optics.dispose();this.renderer.dispose();
    this.heroes.dispose()
  }
}
