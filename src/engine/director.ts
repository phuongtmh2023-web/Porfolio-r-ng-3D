import {frame as nextFrame,cancel as cancelFrame} from './clock'
import {weatherAccent,respond,reflected,resetResponse} from './response'
/**
 * V18 · CINEMATIC DIRECTOR (real 3-D)
 * ------------------------------------------------------------------
 * One master clock drives: camera, chest body dynamics, lock, lid rigid-body hinge,
 * secondary motion (handles), interior light, 3-D smoke, the manuscript's rise / flight
 * and its audio events. Everything cross-system happens through named EVENTS.
 * The chest lid rotates about the real hinge axis (LID_PIVOT), the manuscript is a real
 * object that lives inside the cavity and is occluded by the real walls (depth test).
 */
import * as THREE from "three";
import { audio } from "./audio";
import { Stage3D } from "../engine3d/stage";
import { BK, type Book3D } from "../engine3d/book";
import { DIM } from "../engine3d/chest";
import { archiveForWorld } from "../content/archives";

export type ExpState =
  | "WORLD_IDLE" | "CHEST_HOVER" | "CHEST_SELECTED" | "CHEST_AWAKENING" | "CHEST_SHAKING" | "CHEST_UNLOCKING"
  | "CHEST_OPENING" | "ENERGY_RELEASE" | "ARCHIVE_REVEAL" | "ARCHIVE_OPENING" | "ARCHIVE_READING" | "PAGE_TURNING"
  | "ARCHIVE_CLOSING" | "CHEST_CLOSING" | "RETURN_TO_WORLD" | "WORLD_TRANSITION";

export interface Callbacks {
  state: (s: ExpState) => void;
  cinematic: (on: boolean) => void;
  ready: () => void;
}
type Quality = "ultra" | "high" | "balanced" | "mobile" | "performance";
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const VEIL = [0.0, 0, 0, 0, 0];
void VEIL;
const LID_MAX = (112 * Math.PI) / 180;
const LID_MASS = [1.35, 1.2, 1.5, 1.6, 1.25];

export class Director {
  stage: Stage3D;
  book: Book3D;
  state: ExpState = "WORLD_IDLE";
  phase: "idle" | "opening" | "reading" | "closing" = "idle";
  private world = 0;
  private raf = 0;
  private last = 0;
  private bus = new Map<string, (() => void)[]>();
  private fired = new Set<string>();
  private t = 0;
  private speed = 1;
  private skipping = false;
  private reduced = false;
  private single = false;
  // body dynamics (metres / radians)
  private bx = 0; private bv = 0; private br = 0; private brv = 0; private bax = 0;
  private lockP = 0; private lockStart = -1; private lockReleased = false;
  private lid = { a: 0, w: 0, state: "closed" as "closed" | "opening" | "open" | "closing", impacts: 0 };
  private hinge: { update: (s: number) => void; stop: () => void } | null = null;
  private hand = [{ th: 0, w: 0, cd: 0 }, { th: 0, w: 0, cd: 0 }];
  private light = 0; private smokeRate = 0;
  private prep: Promise<void> | null = null; private prepKey = "";
  private tieFrom=0;private flyFrom=0;private riseFrom=0;
  private ct = 0; private closeStage = 0;
  private shakeKicks: [number, number][] = [];
  private lastImpact = 0;
  private tStop = -1;
  private heroEls: HTMLElement[] = [];
  private hero = { left: 0, top: 0, width: 1, height: 1 };
  private d0 = 3.4;
  private bk = { rise: 0, fly: 0, open: 0 };
  private readScale = 1;
  private readonly slotPos = new THREE.Vector3();
  private readonly slotScale = new THREE.Vector3();
  private readonly slotQuat = new THREE.Quaternion();
  private readonly faceQuat = new THREE.Quaternion();
  private readonly flatTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  private readonly faceTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, 0, 0));
  private readonly bookOffset = new THREE.Vector3();
  private readonly livePos = new THREE.Vector3();
  private readonly puffOrigin = new THREE.Vector3();
  private camT = { el: 0.24, dist: 3.4, ty: 0.28, ox: 0, oy: 0, az: 0 };
  private fade = 1; // chest opacity
  private glCanvas: HTMLCanvasElement;
  private smokeAcc = 0;

  constructor(private root: HTMLElement, private worldEl: HTMLElement, private cb: Callbacks) {
    this.glCanvas = root.querySelector("[data-gl]") as HTMLCanvasElement;
    this.stage = new Stage3D(this.glCanvas);
    this.book = this.stage.book;
    this.book.onEvent((n) => this.emit(n));
    this.wire();
    window.addEventListener("resize", this.onResize);
  }
  destroy() {
    this.invalidate()
    cancelFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    this.hinge?.stop();
    this.book.stock.dispose();this.stage.dispose();audio.cancelSequence();audio.stopAmbience();
  }
  private onResize = () => {
    if (this.phase === "idle") {
      if(this.heroIdle&&this.heroes.state==="INTERACTION_ENABLED")this.showIdle();
      return;
    }
    this.stage.resize();
    this.readDrawn=-1;this.computeReadPose();
    this.book.relayout();
  };

  /* ───────────── event bus ───────────── */
  private on(n: string, f: () => void) { (this.bus.get(n) || this.bus.set(n, []).get(n)!).push(f); }
  emit(n: string) { this.bus.get(n)?.forEach((f) => f()); }
  private setState(s: ExpState) { this.state = s; this.cb.state(s); }
  private once(n: string, cond: boolean) { if (cond && !this.fired.has(n)) { this.fired.add(n); this.emit(n); } }
  private pan() {
    const c = this.stage.chest;
    if (!c) return 0;
    const p = this.stage.project(c.root.position.clone().add(new THREE.Vector3(0, 0.3, 0)));
    return audio.panFor(p.x);
  }

  private wire() {
    const w = () => this.world;
    this.on("CHEST_CLICKED", () => { audio.beginSequence(); audio.chestKnock(this.pan());respond(this.world,"wake",this.reduced); audio.duckAmbience(0.35, 0.35); this.setState("CHEST_AWAKENING"); });
    this.on("ANTICIPATION_STARTED", () => audio.anticipation(w(), 1.5));
    this.on("SHAKE_STARTED", () => { this.setState("CHEST_SHAKING"); audio.woodCreak(0.6, this.pan(), 0.7); audio.rattleBurst(0.6, this.pan(), w()); });
    this.on("SHAKE_KICK", () => { audio.woodCreak(0.95, this.pan(), 0.4); audio.rattleBurst(1, this.pan(), w()); });
    this.on("UNLOCK_STARTED", () => { this.setState("CHEST_UNLOCKING"); audio.mechanismTurn(0.3, w(), this.pan()); this.lockStart = this.t; });
    this.on("LOCK_RELEASED", () => {
      audio.mechanicalClack(w(), this.pan());
      this.bv += 0.28; this.brv += 0.5;
      this.smokeRate = 0;
      this.hand.forEach((h, i) => { h.w += 2.2 * (i ? 1 : -1); });
    });
    this.on("LID_STARTED", () => { this.setState("CHEST_OPENING"); this.hinge = audio.hinge(w(), this.pan()); });
    this.on("LID_GAP", () => { audio.airRelease(this.pan());respond(this.world,"lid",this.reduced); this.smokeRate = 0.5; this.puff(7, 0.5, true); });
    this.on("SMOKE_BURST", () => { this.setState("ENERGY_RELEASE"); audio.smokeBurst(w()); this.smokeRate = 1; this.puff(16, 1, false); });
    this.on("LID_STOPPED", () => { this.hinge?.stop(); this.hinge = null; audio.lidImpact(clamp(this.lastImpact / 6), w(), this.pan()); this.bv -= 0.18; this.puff(6, 0.7, false); this.tStop = this.t; });
    this.on("ARCHIVE_REVEAL", () => { this.setState("ARCHIVE_REVEAL"); audio.reveal();respond(this.world,"reveal",this.reduced); });
    this.on("ARCHIVE_OPENING", () => { this.setState("ARCHIVE_OPENING");audio.fasten("touch") });
    this.on("UNFASTEN", () => audio.fasten("latch"))
    this.on("BINDING_DRAW",()=>audio.fasten("draw"))
    this.on("BINDING_DROP",()=>audio.fasten("drop"))
    this.on("LOCK_TRAVEL",()=>audio.winding(this.pan()))
    this.on("COVER_OPEN", () => { respond(this.world,"paper",this.reduced||this.skipping); void this.book.turnStep(true, 1.15).then(() => this.emit("ARCHIVE_READY")); });
    this.on("ARCHIVE_READY", () => {
      if (this.phase !== "opening") return;
      this.phase = "reading"; this.setState("ARCHIVE_READING");
      this.skipping = false; this.speed = 1; audio.silent = false;
      audio.duckAmbience(0.8, 0.8);
      this.stage.optics.active=true;this.glCanvas.style.pointerEvents = "auto";
      this.cb.ready();
    });
  }

  /* ───────────── preparation (chest + manuscript materials) ───────────── */
  get heroes(){return this.stage.heroes}
  private generation=0
  private archive:Promise<void>|null=null
  prepare(world: number, quality: Quality, single: boolean, _reduced: boolean) {
    const key=['master-v25',world,quality,single].join('|')
    if(this.prepKey===key&&this.prep)return this.prep
    this.invalidate()
    const ticket=this.generation
    this.prepKey=key
    this.heroIdle=false
    const rig=this.heroes.require(world)
    this.prep=rig.then(async()=>{
      if(ticket===this.generation)await this.heroes.compile(world)
    })
    // The current chest stays closed while the next rig is built in a
    // worker. Prepare the hidden manuscript in parallel, never on the
    // critical path of presenting the rig. Each new selection cancels both.
    const manuscript=this.book.load(archiveForWorld(world),{single,quality,reduced:false})
    this.archive=Promise.all([manuscript,rig]).then(async()=>{
      if(ticket===this.generation)await this.heroes.compile(world,true)
    })
    // The book may fail before the rig resolves. Preserve the rejection
    // for the UI while preventing an unhandled rejection on a lost race.
    void this.archive.catch(()=>{})
    return this.prep
  }
  prepareArchive(){
    if(!this.archive)throw Error('Archive preparation was cancelled')
    return this.archive
  }
  invalidate() {
    this.generation++
    this.book.cancelLoad()
    this.prepKey="";this.prep=null;this.archive=null
  }

  readonly sound=audio;
  private heroIdle=false;
  // The book leaves the rolling deck during its existing flight curve.
  // Follow the same curve in reverse as it settles back into the chest.
  get bookLift(){return this.phase==='reading'?1:this.bk.fly}
  get isFocused(){return this.heroIdle}
  private focus(){return [.373,.406,.333,.391,.452][this.world]}
  private fit(){return [.855,.843,.898,.86,.739][this.world]}
  // Measure the carousel in the ship's local frame. The WebGL layer inherits
  // exactly the same transform as the deck, including during slide transitions.
  private deckRect(item:Element){
    const style=this.worldEl.style,prior=style.transform
    if(!prior)return item.getBoundingClientRect()
    style.transform='none'
    try{return item.getBoundingClientRect()}finally{style.transform=prior}
  }
  private movement?:Animation
  async present(i:number,quality:Quality,reduced:boolean,commit:()=>void){
    const slot=document.querySelector<HTMLElement>('[data-selected-chest]')!
    const next=document.querySelector<HTMLElement>('[data-slot="'+i+'"]')!
    const source=this.deckRect(next.closest('button')!)
    const current=this.deckRect(slot)
    // Reversals may arrive before the old slot has completed its CSS scale.
    // Use the untransformed centre geometry, never that transient width.
    const button=slot.closest('button')!
    const box=getComputedStyle(button)
    current.width=parseFloat(box.width);current.height=parseFloat(box.height)
    current.x=(innerWidth-current.width)/2
    current.y=innerHeight-parseFloat(box.bottom)-current.height
    this.movement?.cancel()
    this.stage.setQuality(quality)
    this.world=i
    this.showIdle(current)
    this.heroIdle=false
    this.heroes.reveal(i)
    slot.removeAttribute('data-rendered')
    next.dataset.rendered=this.stage.chest!.root.uuid
    this.root.style.display='block'
    this.heroes.state='HERO_VISIBLE'
    commit()
    if(slot!==next&&!reduced){
      const dx=(source.left+source.width/2)-(current.left+current.width/2)
      const dy=(source.top+source.height/2)-(current.top+current.height/2)
      this.glCanvas.style.transformOrigin=(current.left+current.width/2)+'px '+(current.top+current.height/2)+'px'
      const a=this.movement=this.glCanvas.animate([
        {transform:'translate('+dx+'px,'+dy+'px) scale('+(source.width/current.width)+')',filter:'brightness(.69) saturate(.62)'},
        {transform:'none',filter:'none'}
      ],{duration:640,easing:'cubic-bezier(0.22,0.8,0.2,1)'})
      await a.finished.catch(()=>{})
      if(a!==this.movement)return
    }
    if(this.world===i&&this.heroes.state==='HERO_VISIBLE'){
      this.heroes.unlock();this.heroIdle=true
    }
  }
  suspend(){
    this.movement?.cancel()
    if(this.phase!=="idle"){cancelFrame(this.raf);audio.cancelSequence();this.stage.optics.reset(true);this.book.stop();this.phase="idle";this.cb.cinematic(false)}
    this.invalidate();this.heroIdle=false;this.root.style.display='none'
    this.heroes.state='LOST'
  }
  showIdle(anchor?:DOMRect){
    if(this.phase!=="idle")return;
    const hero=document.querySelector<HTMLElement>("[data-selected-chest]");
    if(!hero)return;
    this.heroIdle=!anchor;

    const st=this.stage;
    st.useChest(this.world);st.resize();
    const ch=st.chest!;
    
    const rect=anchor||this.deckRect(hero);
    st.setHeroOffset({...rect,left:(innerWidth-rect.width)/2,top:rect.top,width:rect.width,height:rect.height});
    const dist=st.heroDist(rect.width*this.fit());
    st.cam={az:-.27,el:.117,ty:this.focus(),tx:0,tz:0,dist,ox:st.cam.ox,oy:st.cam.oy};
    st.applyCamera();st.setChestOpacity(1);st.smoke.clear();
    st.read.intensity=st.readFill.intensity=0;st.rim.intensity=this.world===2?1.15:1.8;
    st.renderer.toneMappingExposure=1.02;
    ch.setLid(0);ch.setLock(0);ch.root.position.set(0,DIM.FOOT,0);ch.root.rotation.set(0,0,0);
    ch.innerLight.visible=true;ch.innerLight.intensity=0;ch.setHandles(0,0);
    this.book.group.visible=false;
    ch.bookSlot.getWorldPosition(this.book.group.position);
    this.book.group.position.y+=BK.cT*ch.bookSlot.scale.x;
    this.book.group.scale.copy(ch.bookSlot.scale);
    this.book.group.rotation.set(-Math.PI/2,0,0);

    this.glCanvas.style.transition="none";this.glCanvas.style.opacity="1";
    this.root.style.opacity="1";
    st.render();
    audio.pose(st.camera,st.chest,this.book.group,this.lid.a,this.smokeRate)
  }
  /* ───────────── OPEN ───────────── */
  async open(world: number, quality: Quality, reduced: boolean, single: boolean) {
    if(this.phase!=="idle"||!this.heroIdle||!this.archive||this.book.arch?.worldIdx!==world||!this.heroes.lock(world))return;
    this.heroIdle=false;
    this.phase = "opening";
    this.world = world; this.reduced = reduced; this.single = single;
    this.setState("CHEST_SELECTED");
    audio.world = world;
    const hero = document.querySelector("[data-hero-img]") as HTMLElement | null;
    if (!hero) { this.phase = "idle"; this.heroes.unlock(); return; }
    const r = this.deckRect(hero);
    this.hero = { left:(innerWidth-r.width)/2, top: r.top, width: r.width, height: r.height };
    this.heroEls = [hero, ...(Array.from(hero.parentElement?.querySelectorAll("[data-hero-hide]") || []) as HTMLElement[])];
    this.cb.cinematic(true);
    await this.archive
    if(this.phase!=='opening')return
    const st = this.stage;
    st.setQuality(quality); st.useChest(world); st.resize();
    // frame the 3-D chest exactly where the carousel's hero chest is
    st.setHeroOffset(this.hero);
    this.d0 = st.heroDist(this.hero.width*this.fit());
    st.cam = { az: -.27, el: .117, dist: this.d0, tx: 0, ty:this.focus(),tz:0,ox:st.cam.ox,oy:st.cam.oy };
    this.camT = {el:.117,dist:this.d0,ty:this.focus(),ox:st.cam.ox,oy:st.cam.oy,az:-.27};
    {
      st.cam.az=this.camT.az=-.27;st.cam.el=this.camT.el=.117;st.cam.ty=this.camT.ty=this.focus();
    }
    const ch = st.chest!;
    ch.setLid(0); ch.setLock(0); ch.setHandles(0, 0);
    ch.root.position.set(0, DIM.FOOT, 0); ch.root.rotation.set(0, 0, 0);
    ch.innerLight.intensity = 0;
    st.setChestOpacity(1);
    st.smoke.clear(); st.smoke.glow = 0;
    // reset sim
    this.t = 0; this.speed = 1; this.skipping = false; this.fired.clear();
    this.bx = this.bv = this.br = this.brv = this.bax = 0;
    this.lockP = 0; this.lockStart = -1; this.lockReleased = false; this.lid = { a: 0, w: 0, state: "closed", impacts: 0 };
    this.hand = [{ th: 0, w: 0, cd: 0 }, { th: 0, w: 0, cd: 0 }];
    this.light = 0; this.smokeRate = 0; this.closeStage = 0; this.tStop = -1; this.fade = 1;
    this.bk = { rise: 0, fly: 0, open: 0 };
    this.shakeKicks = [[0.95, 1], [1.12, -1]];
    this.book.reduced=reduced;this.book.setTie(0);
    this.book.t = 0; this.book.start(); this.book.refresh(true);
    this.readDrawn=-1;this.computeReadPose();
    this.applyScene(0);
    
    this.root.style.display = "block"; this.root.style.opacity = "1"; this.root.style.pointerEvents = "none";
    this.glCanvas.style.opacity = "1"; this.glCanvas.style.transition = "none";
    // showIdle already presented this closed pose. Redrawing it here would
    // queue another complete frame before the first movement or page.
    audio.pose(st.camera,st.chest,this.book.group,this.lid.a,this.smokeRate)
    this.worldEl.style.filter = "";
    this.last = performance.now();
    this.emit("CHEST_CLICKED");
    cancelFrame(this.raf);
    if (reduced) { this.runReduced(); return; }
    this.raf = nextFrame(this.loop);
  }

  private runReduced() {
    // reduced motion: lid open, document straight to the reader, no shaking
    this.lid = { a: LID_MAX * 0.9, w: 0, state: "open", impacts: 1 };
    this.lockP = 1; this.bk = { rise: 1, fly: 1, open: 0 }; this.fade = 0;
    this.book.setTie(1); this.book.t = 1; this.book.refresh(true);
    this.worldEl.style.filter = "";
    this.phase = "opening"; this.setState("ARCHIVE_OPENING");
    this.camT = { el: 0.12, dist: this.d0 * 0.9, ty: 0.4, ox: 0, oy: 0, az: 0 };
    this.stage.cam = { az: 0, el: 0.12, dist: this.d0 * 0.9, tx: 0, ty: 0.4, tz: 0, ox: 0, oy: 0 };
    window.setTimeout(() => this.emit("ARCHIVE_READY"), 300);
    this.raf = nextFrame(this.loop);
  }

  skip() {
    if (this.phase !== "opening" || this.skipping) return;
    this.skipping = true; this.speed = 7;
    resetResponse(); audio.cancelSequence(); audio.silent = true;
    this.hinge?.stop(); this.hinge = null;
  }

  /* ───────────── CLOSE ───────────── */
  closeArchive() {
    if (this.phase === "closing" || this.phase === "idle") return;
    if(this.phase==="opening" && this.lid.a<.045){this.hardReset();return}
    if (this.phase === "opening") { audio.cancelSequence(); this.hinge?.stop(); this.hinge = null; }
    audio.silent = false;
    this.skipping = false; this.speed = 1;
    // bring the archive back into a valid closed state if we interrupted the reveal
    if (this.phase === "opening") {
      this.book.stop(); this.book.t = 0; this.book.refresh(true); this.book.start();
      this.bk.open = 0;
      if (this.bk.fly < 1 && this.bk.rise < 1) { this.bk.fly = 0; }
      if (this.lid.state !== "open") { this.lid.a = Math.max(this.lid.a, 0.3); this.lid.state = "open"; this.lid.w = 0; }
    }
    this.tieFrom=this.book.strap;this.flyFrom=this.bk.fly;this.riseFrom=this.bk.rise;
    this.phase = "closing"; this.ct = 0; this.closeStage = 0;
    
    this.stage.optics.reset();this.stage.optics.active=false;this.glCanvas.style.pointerEvents = "none";
    this.setState("ARCHIVE_CLOSING");audio.duckAmbience(.36,.55);
    this.smokeRate = 0;
    cancelFrame(this.raf);
    this.last = performance.now();
    this.raf = nextFrame(this.loop);
  }

  /* ───────────── main loop ───────────── */
  private readDrawn=-1
  private loop = (now: number) => {
    this.raf = nextFrame(this.loop);
    const elapsed=Math.max(0,(now-this.last)/1000)
    const dt = Math.min(.065,elapsed);
    this.last = now;
    if (this.phase === "opening"&&!this.reduced) this.tickOpening(dt * this.speed);
    else if (this.phase === "closing") {
      this.tickClosing(this.reduced?Math.min(.4,elapsed):dt)
    }
    const sdt = dt * (this.phase === "opening" ? this.speed : 1);
    const changed=this.stage.optics.tick(dt)
    if(this.phase==="reading"){
      const prev=this.book.revision
      this.book.update(dt,now)
      if(this.readDrawn===this.book.revision&&prev===this.book.revision&&!changed&&this.book.state==="PAGE_IDLE")return
      this.readDrawn=this.book.revision
      this.applyScene(dt);this.stage.render();audio.pose(this.stage.camera,this.stage.chest,this.book.group,this.lid.a,this.smokeRate);return
    }
    this.readDrawn=-1
    if(this.phase==="idle")return;
    this.advanceSim(sdt);
    this.emitSmoke(sdt);
    this.stage.smoke.update(Math.min(sdt, 0.08), this.stage.camera, this.stage.vh);
    this.book.update(dt, now);
    this.applyScene(dt);
    this.stage.render();audio.pose(this.stage.camera,this.stage.chest,this.book.group,this.lid.a,this.smokeRate);

  };

  private emitSmoke(dt: number) {
    const ch = this.stage.chest; if (!ch || this.smokeRate <= 0) return;
    this.smokeAcc += dt * this.smokeRate * (this.stage.quality === "mobile" ? 22 : 36);
    const n = Math.floor(this.smokeAcc); this.smokeAcc -= n;
    for (let i = 0; i < n; i++) this.emitOne(this.lid.a > 0.54 ? "cavity" : "gap");
  }
  private emitOne(where: "cavity" | "gap") {
    if(this.lid.a<.045)return;
    const ch = this.stage.chest!; const s = this.stage.smoke;
    const p = this.puffOrigin;
    if (where === "gap") { p.set((Math.random() - 0.5) * 0.7, ch.lidPivot.position.y+.009, ch.gapEmitter.position.z); ch.root.localToWorld(p); s.emit(p, 0.13, 0.035, 0.095, 1.9, 0.24); }
    else { p.set((Math.random() - 0.5) * 0.74, ch.lidPivot.position.y+.013, (Math.random() - 0.5) * 0.27); ch.root.localToWorld(p); s.emit(p, 0.28, 0.048, 0.158, 2.7, 0.23); }
  }
  private puff(n: number, k: number, gap: boolean) { for (let i = 0; i < n; i++) this.emitOne(gap ? "gap" : "cavity"); void k; }

  /* ───────────── opening timeline ───────────── */
  private tickOpening(dt: number) {
    this.t += dt;
    const t = this.t;
    this.once("ANTICIPATION_STARTED", t >= 0.2);
    this.once("SHAKE_STARTED", t >= 0.7);
    for (const [kt] of this.shakeKicks) { const id = "KICK" + kt; if (t >= kt && !this.fired.has(id)) { this.fired.add(id); this.emit("SHAKE_KICK"); this.bv += (kt < 1 ? 1 : -1) * 0.75; this.brv += (kt < 1 ? 1 : -1) * 0.9; } }
    this.once("UNLOCK_STARTED", t >= 1.2);
    if (this.lockStart >= 0) this.lockP = clamp((t - this.lockStart) / 0.3);
    this.once('LOCK_TRAVEL',this.lockP>.32)
    if (!this.lockReleased && this.lockP >= 0.72) { this.lockReleased = true; this.emit("LOCK_RELEASED"); }
    if (this.lockReleased && this.lid.state === "closed" && t >= 1.5) { this.lid.state = "opening"; this.lid.w = 1.6; this.fired.add("LID_STARTED"); this.emit("LID_STARTED"); }
    // camera: push in on the lock, then rise to look down into the cavity
    const c = this.camT, d0 = this.d0, vh = window.innerHeight;
    if (t < 0.2) { c.dist = d0; c.el = 0.2; }
    else if (t < 1.5) { c.dist = d0 * (t < 0.7 ? 0.97 : 0.93); c.el = 0.22; c.ty = 0.3; }
    else if (this.tStop < 0) { c.dist = d0 * 0.8; c.el = 0.42; c.ty = 0.33; c.oy *= 0.98; }
    else { c.dist = d0 * 0.62; c.el = 0.66; c.ty = 0.3; c.ox = 0; c.oy = vh * 0.02; }
    {
      const blend=smooth((t-.2)/2.1);
      c.az=-.27+.22*blend;c.el=.117+(c.el-.117)*blend;
      c.ty=this.focus()+(c.ty-this.focus())*blend;
    }
    if (this.lid.a > 0.2) { c.ox *= 0.985; }
    // interior light: energy released after the lid breaks open, decays to a lingering glow
    const lt = this.lid.a;
    const rel = smooth((lt - 0.35) / 0.9);
    const settle = this.tStop >= 0 ? clamp((t - this.tStop) / 3.0) : 0;
    this.light = rel * (1 - 0.65 * settle);
    // archive reveal
    if (this.tStop >= 0) {
      const rv = this.tStop + 0.35;
      this.once("ARCHIVE_REVEAL", t >= rv);
      if (t >= rv) this.bk.rise = smooth((t - rv) / 1.05);
      const fl = rv + 1.0;
      if (t >= fl) {
        this.bk.fly = smooth((t - fl) / 1.25);
        const f = clamp((t - fl) / 1.25);
        c.az = 0; c.el = 0.66 + (0.1 - 0.66) * smooth(f); c.dist = d0 * (0.62 + (0.85 - 0.62) * smooth(f)); c.ty = 0.3 + 0.12 * smooth(f); c.ox = 0; c.oy = 0;
        this.fade = 1 - smooth((t - fl - 0.2) / 0.9);
        
        this.smokeRate = Math.max(0, this.smokeRate - dt * 0.7);
        const loosen = t-fl-1.45;
        this.once("ARCHIVE_OPENING",loosen>=0);
        if(loosen>=0)this.book.setTie(clamp(loosen/1.85))
        this.once("UNFASTEN",this.book.strap>=(this.world===3?.165:.112))
        this.once("BINDING_DRAW",this.book.strap>=.316)
        this.once("BINDING_DROP",this.book.strap>=.81)
        this.once("COVER_OPEN",loosen>=2.02);
        
      }
    }
    if (this.smokeRate > 0 && this.tStop >= 0 && t > this.tStop + 0.6) this.smokeRate = Math.max(0, this.smokeRate - dt * .84);
  }

  private tickClosing(dt: number) {
    this.ct += dt;
    const ct = this.ct, b = this.book, c = this.camT, d0 = this.d0;
    if (this.closeStage === 0) {
      this.closeStage = 1;
      const go = () => { if(this.phase!=="closing")return;this.closeStage = 2; this.ct = 0; audio.bookClosed(); this.emit("ARCHIVE_CLOSED"); };
      if (b.t > 0 && !this.reduced) void b.jumpTo(0).then(go); else { b.t = 0; b.refresh(true); go(); }
    } else if (this.closeStage === 2) {
      // strap ties again, then the document returns into the cavity
      const duration=this.reduced?.01:1.85,delay=.19+duration*this.tieFrom+.36;
      b.setTie(Math.max(0,this.tieFrom-Math.max(0,ct-.19)/duration))
      if(this.tieFrom>0 && ct>.19 && !this.fired.has('drawTie')){this.fired.add('drawTie');audio.drawLaces()}
      if(!this.reduced&&ct>.19){
        for(const [key,f,step] of [['gather',.78,'drop'],['thread',.39,'draw'],['knot',.147,'latch'],['seated',.016,'seat']] as const){
          if(this.tieFrom<f||this.fired.has(key)||b.strap>f)continue
          this.fired.add(key)
          if(step==='latch')audio.tightenKnot()
          else audio.fasten(step,true)
        }
      }
      if (ct > delay) {
        if(!this.fired.has('returnSound')){this.fired.add('returnSound');audio.archiveReturn()}
        if(this.reduced){
          // The accessibility path opens in place. Stay in the same pose
          // through binding, then restore the closed rig without a camera flight.
          this.lid={a:0,w:0,state:'closed',impacts:0}
          this.light=this.lockP=0
          this.setState("CHEST_CLOSING")
          audio.lockEngage(this.world)
          this.emit("CHEST_CLOSED")
          this.setState("RETURN_TO_WORLD")
          this.finishClose()
          return
        }
        const a = smooth((ct - delay) / 1.1);
        this.bk.fly = this.flyFrom*(1 - a); this.bk.rise = this.riseFrom;
        this.fade = 1-this.bk.fly;
        c.el = 0.1 + (0.66 - 0.1) * a; c.dist = d0 * (0.85 - 0.23 * a); c.ty = 0.42 - 0.12 * a;
        
        if (a >= 1) { this.closeStage = 3; this.ct = 0; }
      }
    } else if (this.closeStage === 3) {
      // lower the document into the cavity, then the lid
      const a = smooth(ct / 0.9);
      this.bk.rise = this.riseFrom*(1 - a);
      if (ct > 0.85 && !this.fired.has("CPUFF")) { this.fired.add("CPUFF"); this.stage.smoke.glow = 0; this.setState("CHEST_CLOSING"); respond(this.world,"return",this.reduced); audio.parchmentMovement(0.4, this.pan()); }
      if (a >= 1) {
        this.closeStage = 4; this.ct = 0;
        this.lid.state = "closing"; this.hinge = audio.hinge(this.world, this.pan(),true); this.lid.w = -0.4; this.lid.impacts = 0;
      }
    } else if (this.closeStage === 4) {
      this.light = Math.max(0, this.light - dt * 0.9);
      if (this.lid.state === "closed") { this.closeStage = 5; this.ct = 0; }
    } else if (this.closeStage === 5) {
      this.lockP = Math.max(0, this.lockP - dt * 3.2);
      if (this.lockP <= 0) {
        audio.lockEngage(this.world); this.closeStage = 6; this.ct = 0; this.emit("CHEST_CLOSED"); this.setState("RETURN_TO_WORLD");
        c.el = 0.2; c.dist = d0; c.ty = 0.3; c.ox = this.stage.cam.ox; c.oy = this.stage.cam.oy;
        this.worldEl.style.filter = "";
      }
    } else if (this.closeStage === 6) {
      // Return the same rig to the carousel framing.
      const h = this.hero;
      c.ox = h.left + h.width / 2 - window.innerWidth / 2; c.oy = h.top + h.height * 0.5 - window.innerHeight / 2;
      {c.az=-.27;c.el=.117;c.ty=this.focus();}
      if (ct > 0.8) this.finishClose();
    }
  }

  private finishClose() {
    cancelFrame(this.raf);
    this.phase = "idle";this.bk={fly:0,rise:0,open:0};this.smokeRate=0;this.smokeAcc=0;
    this.hinge?.stop(); this.hinge = null;
    this.stage.optics.reset(true);this.book.stop();
    this.root.style.display = "block";
    this.heroEls.forEach((e) => { e.style.transition = ""; e.style.opacity = ""; e.style.visibility = ""; });
    this.worldEl.style.filter = "";
    resetResponse();audio.duckAmbience(1, 1.2);
    this.fired.clear();
    this.setState("WORLD_IDLE");
    this.heroes.unlock();this.cb.cinematic(false);
    this.showIdle();
  }

  hardReset() {
    if (this.phase === "idle") return;
    audio.cancelSequence(); audio.silent = false;
    this.lid = { a: 0, w: 0, state: "closed", impacts: 0 }; this.lockP = 0; this.light = 0;
    this.finishClose();
  }

  /* ───────────── physics ───────────── */
  private advanceSim(dt: number) {
    const n = Math.min(40, Math.max(1, Math.round(dt / (1 / 240)))), h = dt / n;
    const t = this.t, amp = this.reduced ? 0.2 : 1;
    for (let i = 0; i < n; i++) {
      let drive = 0;
      if (this.phase === "opening") {
        const env = t < 0.7 ? 0 : t < 1.2 ? smooth((t - 0.7) / 0.5) * 0.9 + 0.1 : Math.exp(-(t - 1.2) * 8) * 0.9;
        const tt = t + i * h;
        drive = env * (Math.sin(tt * 2 * Math.PI * 8.5) * 0.6 + Math.sin(tt * 2 * Math.PI * 13.5 + 1.3) * 0.45 + Math.sin(tt * 2 * Math.PI * 5.1 + 0.4) * 0.35);
      }
      const a = drive * 13 * amp - 1100 * this.bx - 17 * this.bv;
      this.bv += a * h; this.bx += this.bv * h; this.bax = a;
      const ar = drive * 9 * amp - 900 * this.br - 14 * this.brv;
      this.brv += ar * h; this.br += this.brv * h;
      // lid: rigid hinge with pressure, weight, damping, stop and bounce
      const L = this.lid, m = LID_MASS[this.world];
      if (L.state === "opening") {
        let al = L.a < 0.16 ? 24 / m : (15 * (1 - 0.35 * (L.a / LID_MAX))) / m;
        al -= 1.3 * L.w;
        if (L.a > 0.74 * LID_MAX) al -= ((26 * (L.a - 0.74 * LID_MAX)) / (0.26 * LID_MAX)) * (1 + 0.2 * m);
        if (L.impacts > 0) al = 9 - 2.2 * L.w;
        L.w += al * h; L.a += L.w * h;
        if (L.a >= LID_MAX) {
          const v = Math.abs(L.w); L.a = LID_MAX; L.w = -v * 0.24; L.impacts++;
          if (L.impacts === 1) { this.lastImpact = v; this.fired.add("LID_STOPPED"); this.emit("LID_STOPPED"); }
          else if (v > 0.8) audio.lidImpact(clamp(v / 10), this.world, this.pan());
          if (v < 0.35) { L.state = "open"; L.w = 0; }
        }
        if (L.a > 0.07) this.once("LID_GAP", true);
        if (L.a > 0.5) this.once("SMOKE_BURST", true);
        if (L.impacts > 0 && Math.abs(L.w) < 0.05 && L.a >= LID_MAX - 0.001) { L.state = "open"; L.w = 0; }
      } else if (L.state === "closing") {
        // someone pushes the lid over centre, then gravity brings it down
        const push = L.a > 1.45 ? -3.2 : 0;
        const al = push - (L.a < 1.5 ? (9 + 9 * (L.a / LID_MAX)) / m : 0) - 1.1 * L.w;
        L.w += al * h; L.a += L.w * h;
        if (L.a <= 0) {
          const v = Math.abs(L.w); L.a = 0;
          if (L.impacts !== -1) { L.impacts = -1; audio.chestClose(clamp(v / 8), this.world,this.pan()); this.hinge?.stop(); this.hinge = null; this.bv += 0.12; this.puff(8, 0.4, true); }
          L.w = v * 0.12;
          if (v < 0.5) { L.state = "closed"; L.w = 0; this.fired.delete("LID_GAP"); this.fired.delete("SMOKE_BURST"); this.fired.delete("LID_STOPPED"); L.impacts = 0; }
        }
        if (L.a < 0) L.a = 0;
      }
    }
    this.hinge?.update(this.lid.w);
    // handles: pendulums driven by body acceleration
    const steps=n,hh=h;
    this.hand.forEach((p, k) => {
      p.cd -= dt;
      for (let i = 0; i < steps; i++) {
        const acc = -95 * p.th - 2.4 * p.w - this.bax * 0.011 * (k ? 1 : -1);
        p.w += acc * hh; p.th += p.w * hh;
        if (Math.abs(p.th) > 0.42) {
          const v = Math.abs(p.w);
          if (v > 0.45 && p.cd <= 0 && this.phase !== "idle" && !audio.silent) { audio.handleImpact(clamp(v / 3.5), this.pan(), this.world); p.cd = 0.12; }
          p.th = Math.sign(p.th) * 0.42; p.w = -p.w * 0.45;
        }
      }
    });
  }

  /* ───────────── reading composition ───────────── */
  private computeReadPose() {
    const st = this.stage;
    const vw = window.innerWidth, vh = window.innerHeight;
    const dRead = 1.2;
    const fov = (st.camera.fov * Math.PI) / 180;
    const ppm = vh / (2 * dRead * Math.tan(fov / 2));
    const spreadW = this.single ? BK.Wp + 0.05 : 2 * BK.Wp + 0.045, spreadH = BK.Hp + 0.03;
    const s = Math.min((vw * (this.single ? 0.94 : 0.9)) / spreadW, (vh * (vw < 769 ? 0.76 : 0.8)) / spreadH) / ppm;
    this.readScale = s;
  }

  /* ───────────── apply everything to the 3-D scene ───────────── */
  private applyScene(dt: number) {
    const st = this.stage, ch = st.chest; if (!ch) return;
    // camera: critically damped follow, never snaps
    const k = 1 - Math.exp(-dt * (this.skipping ? 14 : 3.6)), c = st.cam, T = this.camT;
    if (dt === 0) { st.cam.el = T.el; st.cam.dist = T.dist; st.cam.ty = T.ty; st.cam.ox = T.ox; st.cam.oy = T.oy; st.cam.az = T.az; }
    else {
      c.el += (T.el - c.el) * k; c.dist += (T.dist - c.dist) * k; c.ty += (T.ty - c.ty) * k; c.ox += (T.ox - c.ox) * k; c.oy += (T.oy - c.oy) * k; c.az += (T.az - c.az) * k;
      if (this.phase === "opening" && this.state !== "ARCHIVE_READING") c.az += Math.sin(this.t * 0.45) * 0.00035; // faint handheld drift
    }
    st.applyCamera()
    // Track the raised book. Translate in camera space, leaving the entire
    // chest intact in the scene as it travels below the normal viewing frustum.
    const lift=smooth((this.bk.fly-.55)/.45)*(1.35+.31*c.dist)
    if(lift>0){st.camera.translateY(lift);st.camera.updateMatrixWorld(true)}
    // chest
    // Do not invalidate an identical shadow atlas for the sub-micron tail of the spring.
    ch.root.position.x = Math.abs(this.bx)<1e-7?0:this.bx
    ch.root.rotation.z = Math.abs(this.br)<1e-7?0:this.br
    ch.setLid(this.lid.a); ch.setLock(this.lockP);
    ch.setHandles(this.hand[0].th, this.hand[1].th);
    ch.innerLight.intensity = this.light * [.051,.052,.045,.035,.049][this.world] * this.fade; if(ch.innerLight.intensity<=.02)ch.innerLight.intensity=0;
    st.smoke.glow = this.light * 0.6;
    st.fill.intensity = (this.world===2?.91:1.03) + this.light * 0.1;
    st.setChestOpacity(1);
    // slight dust of light exposure
    st.renderer.toneMappingExposure = 1.02;
    // reading lights
    const reading = this.bk.fly;
    const at=performance.now()*.001
    const pulse=this.reduced?0:reflected(this.world,at)
    const local=this.reduced?0:weatherAccent(this.world,at)
    st.rim.intensity=(this.world===2?1.15:1.8)*(1+local+this.light*.065+pulse*.075);
    st.read.intensity=reading*(.55+.048*pulse)
    st.readFill.intensity=reading*.12
    st.read.position.x=-.6+.12*pulse
    // manuscript pose
    // Resolve only the manuscript socket and its ancestors here. The renderer
    // updates all remaining transforms once before its shadow and colour passes.
    ch.bookSlot.updateWorldMatrix(true,false);
    const b = this.book.group, bk = this.bk;
    const slot = this.slotPos, sq = this.slotQuat, ss = this.slotScale;
    ch.bookSlot.matrixWorld.decompose(slot, sq, ss);
    const rise = smooth(bk.rise);
    const bob = Math.sin(this.t * 2.2) * 0.006 * rise * (1 - bk.fly);
    slot.add(this.bookOffset.set(0, BK.cT * ss.x + rise * 0.5 + bob, rise * 0.06));
    const faceQ = this.faceQuat.copy(st.camera.quaternion).multiply(this.faceTilt);
    const f = smooth(bk.fly);
    // The flight follows the live camera. Keep both stages of the original
    // rotation interpolation while reusing the temporary vectors.
    const offset=this.single ? (.006-(.006+BK.Wp*.5)*this.book.coverFraction)*this.readScale : 0;
    const live=this.livePos.set(offset,0,-1.2).applyQuaternion(st.camera.quaternion).add(st.camera.position);
    b.position.copy(slot).lerp(live,f)
    if(lift>0)b.position.addScaledVector(this.bookOffset.set(0,1,0).applyQuaternion(st.camera.quaternion),lift*(1-f))
    b.quaternion.copy(sq.multiply(this.flatTilt).slerp(faceQ,.62*rise).slerp(faceQ,f));
    const targetScale=this.single ? this.readScale*(.821+.179*this.book.coverFraction) : this.readScale
    const sc = ss.x + (targetScale - ss.x) * f;
    b.scale.setScalar(sc);
    b.visible = true;
  }
}
