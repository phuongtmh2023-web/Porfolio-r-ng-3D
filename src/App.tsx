import {releaseSea} from './engine3d/tide'
import {language} from './portfolio/locale'
import {menus,intro} from './portfolio/content'
import {ARCHIVES} from './content/archives'
import type {Controls} from './Portfolio'
import {flushSync} from "react-dom"
import {Access} from './components/Access'
import {access,useIdentity} from './content/store'
import {Debug} from './components/Debug'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {useDeckMotion} from './engine/seaMotion'
import {LivingWorld} from "./components/LivingWorld";
import { WORLDS, asset } from "./data";
import { Cinematic } from "./components/Cinematic";
import { Reader } from "./components/Reader";
import { Director, type ExpState } from "./engine/director";
import { audio } from "./engine/audio";

// Keep the original slot canvases for deck measurements. On tall phones the
// outer two slots are entirely outside the crop. Decode them when needed.
const portrait=matchMedia('(max-width:768px) and (max-aspect-ratio:2/3) and (min-height:591px)')
const stills=new Map<number,Promise<string>>()
function slot(i:number){
  let pending=stills.get(i)
  if(!pending){
    pending=(async()=>{
      const src=asset('slot-'+i+'.webp')
      const im=new Image()
      im.src=src
      try{await im.decode();return src}
      catch{
        if(window.treasureSnapshot)return src
        // Original PNG is also deployed for browsers without WebP decoding.
        im.src=asset('slot-'+i+'.png')
        await im.decode()
        return im.src
      }
    })().catch(error=>{stills.delete(i);throw error})
    stills.set(i,pending)
  }
  return pending
}
const N = WORLDS.length;
const HERO_H = 23; // chest height in "u" units (1u = ~1vw)

// carousel slots, expressed relative to the active chest (unchanged from V16)
const SLOT: Record<number, { x: number; y: number; s: number; b: number; sat: number; blur: number; z: number; o: number }> = {
  0: { x: 0, y: 0, s: 1, b: 1.04, sat: 1.05, blur: 0, z: 30, o: 1 },
  1: { x: 31, y: -1.3, s: 0.64, b: 0.69, sat: 0.62, blur: 1.1, z: 20, o: 1 },
  "-1": { x: -31, y: -1.3, s: 0.64, b: 0.69, sat: 0.62, blur: 1.1, z: 20, o: 1 },
  2: { x: 49, y: -2.6, s: 0.46, b: 0.48, sat: 0.5, blur: 2.2, z: 10, o: 0.95 },
  "-2": { x: -49, y: -2.6, s: 0.46, b: 0.48, sat: 0.5, blur: 2.2, z: 10, o: 0.95 },
};

const offsetOf = (i: number, active: number) => ((i - active + 7) % N) - 2;
const pad = (n: number) => String(n).padStart(2, "0");
type Quality = "ultra" | "high" | "balanced" | "mobile" | "performance";
const detectQuality = (): Quality => {
  if (window.innerWidth < 769) return "mobile";
  const c = navigator.hardwareConcurrency || 4;
  return c >= 8 ? "ultra" : c >= 4 ? "high" : "balanced";
};


export default function App({lang,route,go,open,home,photo,position}:Controls) {
  const [active, setActive] = useState(route.mode==='book'?route.world:0);
  const [stillsReady,paint]=useState<Record<number,string>>({})
  const [tall,setTall]=useState(portrait.matches)
  const [switched,warmAll]=useState(false)
  useEffect(()=>{
    const resize=()=>setTall(portrait.matches)
    portrait.addEventListener('change',resize)
    return ()=>portrait.removeEventListener('change',resize)
  },[])
  useEffect(()=>{
    let live=true
    WORLDS.forEach((_,i)=>{
      const distance=Math.abs(offsetOf(i,active))
      if(!switched&&(!distance||(tall&&distance===2)))return
      void slot(i).then(src=>{if(live)paint(prev=>prev[i]===src?prev:{...prev,[i]:src})},()=>{})
    })
    return ()=>{live=false}
  },[active,tall,switched])
  const [jump, setJump] = useState<number[]>([]);
  const [mobile, setMobile] = useState(window.innerWidth<769);
  const entered=true
  const [muted, setMuted] = useState(true);
  const [headphones,setPhones]=useState(audio.settings.headphones)
  const [blocked,setBlocked]=useState(false)
  useEffect(()=>{
    const update=(e:Event)=>setBlocked((e as CustomEvent<boolean>).detail)
    window.addEventListener('lt-audio',update)
    return ()=>window.removeEventListener('lt-audio',update)
  },[])
  const [effects,setEffects]=useState(audio.settings.effects);
  const [background,setBackground]=useState(audio.settings.ambience);
  const [volume, setVolume] = useState(audio.settings.volume);
  const [ambience, setAmbience] = useState(audio.settings.ambient);
  const [settings, setSettings] = useState(false);
  const [quality,setQuality]=useState<Quality>(detectQuality)
  const [profile,choose]=useState<Quality|"auto">("auto")
  const [debug,panel]=useState(location.search.includes("debug"))
  const who=useIdentity()
  const [reduced, setReduced] = useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [cine, setCine] = useState(false);
  const [exp, setExp] = useState<ExpState>("WORLD_IDLE");
  const [prepared,readyWorld]=useState(-1)
  const [reading, setReading] = useState(false);
  const [hover, setHover] = useState(false);
  const [dir, setDir] = useState<Director | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const oceanHost = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const cineRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: 0, time:0, down: false, moved: false });
  const wheelLock = useRef(0);
  const dirRef = useRef<Director | null>(null);
  const invitation = useRef<HTMLDivElement>(null)
  const caption = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const tip=invitation.current,title=caption.current
    if(!tip||!title)return
    // A moving chest can enter a stationary cursor. Keep the invitation
    // out of the chapter copy when the viewport has no free strip here.
    const fit=()=>{tip.style.visibility=title.getBoundingClientRect().bottom+5>tip.getBoundingClientRect().top?'hidden':''}
    fit()
    const ro=new ResizeObserver(fit)
    ro.observe(title);ro.observe(tip);ro.observe(document.documentElement)
    return ()=>ro.disconnect()
  },[active,hover,cine,entered])
  useDeckMotion(worldRef,cineRef,active,reduced,dirRef)

  useEffect(() => {
    const on = () => setMobile(window.innerWidth < 769);
    on();
    window.addEventListener("resize", on);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const h = () => setReduced(mq.matches);
    mq.addEventListener("change", h);
    return () => { window.removeEventListener("resize", on); mq.removeEventListener("change", h); };
  }, []);

  // the director owns the cinematic timeline
  useEffect(() => {
    if (!cineRef.current || !worldRef.current) return;
    const d = new Director(cineRef.current, worldRef.current, {
      state: setExp,
      cinematic: (on) => { setCine(on); if (!on) { setReading(false); setHover(false); } },
      ready: () => setReading(true),
    });
    dirRef.current = d;
    setDir(d);
    if(location.hostname==="127.0.0.1")(window as unknown as { __lt: Director }).__lt = d; // handy for QA
    return () => { releaseSea();d.destroy(); dirRef.current = null; };
  }, []);

  const [target,requestWorld]=useState(route.mode==='book'?route.world:0)
  const [fault,warning]=useState('')
  const [retry,again]=useState(0)

  useEffect(()=>{
    if(!dir)return
    const canvas=dir.stage.canvas
    function lost(e:Event){e.preventDefault();dir!.suspend();readyWorld(-1);warning('Mất kết nối đồ họa. Đang chờ khôi phục…')}
    function restore(){dir!.stage.restoreContext();dir!.heroes.state='LOADING';again(n=>n+1)}
    canvas.addEventListener('webglcontextlost',lost)
    canvas.addEventListener('webglcontextrestored',restore)
    return ()=>{canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restore)}
  },[dir])
  useEffect(()=>{
    if(!dir||cine||dir.heroes.state==='LOST')return
    if(prepared===target&&dir.isFocused&&dir.stage.chest?.worldIdx===target&&dir.book.single===mobile&&dir.stage.quality===quality){readyWorld(target);return}
    let live=true,shown=false
    const timeout=window.setTimeout(()=>{
      if(!live)return
      live=false
      dir.invalidate()
      warning(shown?'Sách tải quá lâu.':'Rương tải quá lâu.')
    },120000)
    readyWorld(-1);warning('')
    const direction=offsetOf(target,active)<0?-1:1
    void dir.prepare(target,quality,mobile,reduced).then(async()=>{
      if(!live||dir.heroes.state==='LOST')return
      const jumpers=WORLDS.flatMap((_,i)=>Math.abs(offsetOf(i,target)-offsetOf(i,active))>2?[i]:[])
      await dir.present(target,quality,reduced,()=>{
        flushSync(()=>{setJump(jumpers);setActive(target);setHover(false)})
        if(target!==active)audio.startAmbience(target)
        if(jumpers.length)requestAnimationFrame(()=>requestAnimationFrame(()=>setJump([])))
      })
      if(!live)return
      shown=true
      await dir.prepareArchive()
      if(!live||dir.heroes.state==='LOST')return
      clearTimeout(timeout)
      readyWorld(target)
      dir.heroes.predict(target,direction)
    }).catch(e=>{
      if(!live||dir.heroes.state==='LOST')return
      console.error('Hero readiness',String(e))
      clearTimeout(timeout)
      dir.invalidate();warning(shown?'Chưa tải được sách.':'Chưa tải được rương.')
    })
    return ()=>{live=false;clearTimeout(timeout)}
  },[dir,target,quality,mobile,retry,cine])

  const select=useCallback((next:number)=>{
    if(cine||!dir?.stage.chest||dir.heroes.state==='LOST')return
    const n=(next+N)%N
    if(n===target)return
    audio.prepareScene(n)
    warmAll(true);readyWorld(-1);requestWorld(n);audio.uiTick()
  },[cine,dir,target])
  const step=useCallback((d:number)=>select(target+d),[target,select])

  const [menu,showMenu]=useState(false)
  const vi=lang==='vi',tr=(a:string,b:string)=>vi?a:b
  const pageRef=useRef(route.page)
  const begin=useRef(route.page)
  const pending=route.mode==='book'
  useEffect(()=>{
    if(!dir||!pending||cine)return
    if(target!==route.world){select(route.world);return}
    if(active!==route.world||prepared!==active||!dir.isFocused)return
    begin.current=pageRef.current=route.page
    setHover(false)
    if(dir.book.arch!==ARCHIVES[active])dir.book.replace(ARCHIVES[active])
    void dir.open(active,quality,reduced,mobile)
  },[pending,route,dir,active,prepared,cine,target,select,quality,reduced,mobile])
  useEffect(()=>{
    if((!pending||route.world!==active)&&dir&&cine&&dir.phase!=='closing'){
      setReading(false);dir.closeArchive()
    }
  },[pending,dir,cine,route.world,active])
  useEffect(()=>{
    if(!dir||prepared!==active||dir.book.arch===ARCHIVES[active])return
    let cancel=0
    const refresh=()=>{
      if(dir.book.busy||dir.phase==='opening'||dir.phase==='closing'){cancel=requestAnimationFrame(refresh);return}
      if(dir.book.arch?.worldIdx===active&&!document.querySelector('.vault'))dir.book.replace(ARCHIVES[active],reading?pageRef.current:undefined)
    }
    refresh()
    return ()=>cancelAnimationFrame(cancel)
  },[lang,dir,prepared,active,reading])
  useEffect(()=>{showMenu(false);setSettings(false)},[route.mode])
  const notePosition=useCallback((id:string)=>{pageRef.current=id;position(id)},[position])
  const openChest=useCallback(()=>{
    if(cine||route.mode!=='home'||target!==active)return
    if(reduced||fault)go(active)
    else open(active)
  },[route.mode,reduced,fault,cine,active,target,open,go])
  const closeArchive=home
  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if(document.querySelector('dialog[open],.folio-quick')||e.defaultPrevented)return
      if(e.key==='Escape'&&(settings||menu)){setSettings(false);showMenu(false);return}
      if(e.target instanceof Element&&e.target.closest("input,textarea,select,.vault,.vault-modal"))return
      if(document.querySelector('.vault,.edit-back'))return
      if (e.key === "Escape") { if (cine) closeArchive(); return; }
      if (cine || !entered||settings) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "Enter" && !(e.target instanceof Element && e.target.closest("button,a,[role=button]"))) {
        e.preventDefault()
        openChest()
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, cine, entered, settings,menu,openChest, closeArchive]);

  // wheel
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (cine||settings) return;
      const now = Date.now();
      if (now - wheelLock.current < 220) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 12) return;
      wheelLock.current = now;
      step(d > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: true });
    return () => el.removeEventListener("wheel", onWheel);
  }, [step, cine,settings]);

  const onPointerDown = (e: React.PointerEvent) => { if (cine) return; drag.current = { x: e.clientX,time:performance.now(), down: true, moved: false }; };
  const onPointerMove = (e: React.PointerEvent) => {
    const el = stageRef.current;
    if (el && !cine && !reduced) {
      el.style.setProperty("--mx", String((e.clientX / window.innerWidth - 0.5) * 2));
      el.style.setProperty("--my", String((e.clientY / window.innerHeight - 0.5) * 2));
    }
    if (drag.current.down && Math.abs(e.clientX - drag.current.x) > 8) drag.current.moved = true;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag.current.down) return;
    const dx = e.clientX - drag.current.x;
    drag.current.down = false;
    if (!cine && Math.abs(dx) > 60) {
      const v=Math.min(1,Math.abs(dx)/Math.max(65,performance.now()-drag.current.time))
      audio.brush(v,dx<0?-.37:.37)
      step(dx < 0 ? 1 : -1)
    } // swipe / drag → change territory
  };

  useEffect(()=>{audio.setMuted(true)},[])
  useEffect(() => { audio.setVolume(volume); }, [volume]);

  const w = WORLDS[active];
  const xm = mobile ? 0.88 : 1;
  useEffect(()=>audio.approach(entered&&hover&&!cine&&!settings),[entered,hover,cine,settings])
  const fade = { opacity: cine ? 0 : 1, transition: "opacity 0.6s ease", pointerEvents: cine ? ("none" as const) : ("auto" as const) };
  const opening = cine && !reading && exp !== "ARCHIVE_CLOSING" && exp !== "CHEST_CLOSING" && exp !== "RETURN_TO_WORLD";

  return (
    <div
      ref={stageRef} inert={route.mode==='quick'}
      className="stage relative h-full w-full overflow-hidden bg-[#07090b] select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => (drag.current.down = false)}
      style={{ cursor: drag.current.down ? "grabbing" : "grab" }}
    >
      {/* ───────── WORLD CAMERA (background + carousel) ───────── */}
      <div ref={worldRef} className="absolute inset-0" style={{ transition: "filter 0.9s ease" }}>
        <div
          className="absolute inset-0"
          style={{ transform: "translate3d(calc(var(--mx) * -0.9vw), calc(var(--my) * -0.6vh), 0)", transition: "transform 0.8s ease-out" }}
        >
          {WORLDS.map((wd, i) => (
            <div key={wd.id} className="absolute inset-0" style={{ opacity: i === active ? 1 : 0, transition: reduced?"none":"opacity .68s ease-in-out" }}>
              <LivingWorld shared={oceanHost} index={i} id={wd.id} active={i===active} reduced={reduced} reading={reading} quality={quality}/>
            </div>
          ))}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{transform:"scale(1.105)"}}>
            <div ref={oceanHost} className="absolute inset-0" />
          </div>
        </div>

        {WORLDS.map((wd, i) => (
          <div
            key={`light-${wd.id}`}
            className="pointer-events-none absolute inset-0"
            style={{
              inset: "-7% -5%", opacity: i === active ? 1 : 0, transition: reduced?"none":"opacity .68s ease-in-out",
              background: `radial-gradient(ellipse 42% 34% at 50% 76%, ${wd.light}, transparent 70%), radial-gradient(ellipse 60% 40% at 50% 40%, ${wd.light.replace(/[\d.]+\)$/, "0.10)")}, transparent 75%)`,
              mixBlendMode: "screen",
            }}
          />
        ))}


        <div
          className="pointer-events-none absolute inset-0"
          style={{
            inset: "-7% -5%",
            background:
              "linear-gradient(to bottom, rgba(5,6,8,0.62) 0%, rgba(5,6,8,0.18) 24%, rgba(5,6,8,0) 40%), linear-gradient(to top, rgba(4,5,7,0.78) 0%, rgba(4,5,7,0.25) 20%, rgba(4,5,7,0) 38%), radial-gradient(ellipse 85% 75% at 50% 55%, transparent 55%, rgba(3,4,6,0.38) 100%)",
          }}
        />

        {/* ───────── TREASURE CAROUSEL ───────── */}
        <div
          className="absolute inset-0"
          style={{ perspective: "1400px", transform: "translate3d(calc(var(--mx) * 0.35vw), 0, 0)", transition: "transform 0.8s ease-out" }}
        >
          {WORLDS.map((c, i) => {
            const off = offsetOf(i, active);
            const s = SLOT[off];
            const jumping = jump.includes(i);
            const hero = off === 0;
            const dur = reduced?"0s":"0.64s";
            const ease = "cubic-bezier(0.22, 0.8, 0.2, 1)";
            const lift = hero && hover && !cine ? 1.07 : 1;
            return (
              <button
                key={c.id}
                type="button"
                aria-label={hero ? `${c.chest} — ${tr('Mở sách','Open book')}` : `${c.chest} — ${c.chapter}`}
                title={c.chest}
                onMouseEnter={() => hero ? setHover(true) : dir?.heroes.hint(i)}
                onMouseLeave={() => hero && setHover(false)}
                onClick={() => {
                  if (drag.current.moved || cine) return;
                  if (!hero || target!==active) select(i);
                  else openChest();
                }}
                className="absolute left-1/2 block border-0 bg-transparent p-0 outline-none"
                style={{
                  bottom: "var(--base)",
                  height: `calc(var(--u) * ${HERO_H})`,
                  zIndex: s.z,
                  transformOrigin: "50% 100%",
                  transform: `translateX(-50%) translate3d(calc(var(--u) * ${s.x * xm}), calc(var(--u) * ${s.y}), 0) scale(${s.s})`,
                  opacity: jumping ? 0 : cine && !hero ? 0.12 : s.o,
                  transition: jumping ? "none" : `transform ${dur} ${ease}, opacity ${cine ? "0.7s" : "0.9s"} ease`,
                  cursor: "pointer",
                }}
              >
                <span
                  className="pointer-events-none absolute left-1/2 block"
                  style={{ bottom: "calc(var(--u) * -0.9)", width: "112%", height: "calc(var(--u) * 3.2)", transform: "translateX(-50%)", background: "radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.5) 38%, transparent 70%)", filter: "blur(7px)", opacity: hero ? 0 : 0.8 }}
                />
                <div
                  className="relative h-full"
                  style={{ transform: "none", transformOrigin: "50% 100%", transition: "transform 0.8s ease-out" }}
                >
                  <canvas data-slot={i} aria-hidden="true" width={864} height={640}
                    {...(hero ? { "data-hero-img": "" } : {})}
                    {...(hero ? {"data-selected-chest":""}:{})}
                    className="block h-full w-auto max-w-none"
                    style={{
                      aspectRatio: '1.35',transform:hero?'none':'scale(1.18)',
                      visibility:hero?'hidden':'visible',background:stillsReady[i]?'url("'+stillsReady[i]+'") center/contain no-repeat':'none',
                      filter: `brightness(${s.b * lift}) saturate(${s.sat}) contrast(${hero ? 1.06 : 0.95}) drop-shadow(0 ${hero ? 10 : 5}px ${hero ? 14 : 8}px rgba(0,0,0,0.5))`,
                      transition: jumping ? "none" : `filter ${hero ? "0.5s" : dur} ${ease}`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* hover invitation — short, no neon, no looping sound */}
      {hover && !cine && entered && (
        <div ref={invitation} className="pointer-events-none absolute left-0 right-0 z-[45] flex justify-center" style={{ bottom: "calc(var(--base) + var(--u) * 24.5)" }}>
          <div key={active} className="unseal">{tr('Mở sách','Open book')}</div>
        </div>
      )}

      <header className="ptop" style={fade} onPointerDown={e=>e.stopPropagation()}>
        <button className="pt-mark" onClick={()=>{if(active!==0)select(0)}} aria-label="The Lost Treasures">
         <svg viewBox="0 0 44 44" width="38" height="38" aria-hidden="true" fill="none" stroke="currentColor">
           <circle cx="22" cy="22" r="17"/><circle cx="22" cy="22" r="14" strokeDasharray="1 3.398"/>
           <path d="M22 0L25 18L44 22L25 25L22 44L19 25L0 22L19 18Z"/><path d="M22 2V42L25 25L3 22L19 18Z" fill="currentColor"/><circle cx="22" cy="22" r="3" fill="#302116"/>
         </svg><span>The Lost Treasures</span>
        </button>
        <nav className={'pt-nav '+(menu?'pt-show':'')} aria-label={tr('Năm quyển','Five books')}>
         {menus[lang].map((title,i)=><button key={title} data-chapter={i} aria-current={active===i?'page':undefined} onClick={()=>go(i)}>{title}</button>)}
        </nav>
        <button data-testid="home-lang" className="pt-lang" onClick={language} aria-label={tr('Đổi sang tiếng Anh','Switch to Vietnamese')}><strong className={vi?'on':''}>VI</strong> / <strong className={!vi?'on':''}>EN</strong></button>
        <button className="pt-menu" onClick={()=>{setSettings(false);showMenu(x=>!x)}} aria-expanded={menu} aria-label={tr('Danh mục','Menu')}>{menu?'✕':'☰'}</button>
      </header>
      <div ref={caption} className="pt-heading" style={fade}>
        <h1>Trần Minh Phương</h1>
        <p className="pt-role">Event Executive / Event Coordinator</p>
        <p className="pt-intro">{intro[lang]}</p>
      </div>
      <section style={fade} className="pt-bottom" onPointerDown={e=>e.stopPropagation()}>
        <div className="pt-carousel">
         <button type="button" aria-label={tr('Rương trước','Previous chest')} onClick={()=>step(-1)} className="arrow-btn prev"><Arrow dir="left" color={w.accent}/></button>
         <div className="pt-info" data-target={target} aria-live="polite"><span>{pad(WORLDS[active].id)} / {pad(N)} · {WORLDS[active].world}</span><h2>{ARCHIVES[active].title}</h2></div>
         <button type="button" aria-label={tr('Rương sau','Next chest')} onClick={()=>step(1)} className="arrow-btn next"><Arrow dir="right" color={w.accent}/></button>
        </div>
        <div className="pt-method">
         <button onClick={()=>open(active)} disabled={prepared!==active||pending}>{prepared!==active||pending?<span className="preparing">{tr('Đang chuẩn bị…','Preparing…')}</span>:tr('Mở sách','Open book')}</button>
         <span aria-hidden="true">·</span>
         <button onClick={()=>go(active)}>{tr('Đọc nhanh','Quick read')}</button>
        </div>
        <div className="pt-actions">
         <button className="pt-gilt" onClick={()=>go(2)}>{tr('Xem sự kiện','View events')}</button>
         <button onClick={()=>go(0,'about-me')}>{tr('Đọc giới thiệu','Read my introduction')}</button>
        </div>
      </section>
      {/* ───────── CINEMATIC LAYER (rig, smoke, archive) ───────── */}
      <Cinematic ref={cineRef} world={active} />
      {cine&&!reduced&&<div aria-hidden="true" data-paper-air className="pointer-events-none absolute inset-0 z-[65] overflow-hidden" />}
      {dir && reading && <Reader lang={lang} language={language} go={go} photo={photo} position={notePosition} focusPage={begin.current} director={dir} world={active} onClose={closeArchive} />}

      {/* cinematic controls: skip · escape · sound (always available) */}
      {opening && (
        <div className="absolute bottom-6 left-0 right-0 z-[80] flex justify-center gap-3" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" className="hud-btn" onClick={() => dirRef.current?.skip()}>{tr('Bỏ qua','Skip')}</button>
          <button type="button" className="hud-btn" onClick={closeArchive}>{tr('Quay lại','Return')}</button>
        </div>
      )}

      {/* ───────── SOUND & SETTINGS ───────── */}
      <div className="pt-options"  onPointerDown={(e) => e.stopPropagation()}>
        <div className="flex gap-2">
          <button type="button" className="hud-btn" aria-pressed={!muted} title={muted?tr('Bật tiếng','Sound on'):tr('Tắt tiếng','Sound off')} aria-label={muted?tr('Bật tiếng','Sound on'):tr('Tắt tiếng','Sound off')} onClick={() => { const m = !muted; setMuted(m); if (!m&&!audio.ctx) audio.init(true); audio.setMuted(m); if (!m) audio.startAmbience(active); }}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 9H7L12 5V19L7 15H3Z"/><path d={muted?'M16 9l6 6m0-6-6 6':'M16 8Q20 12 16 16M19 5Q26 12 19 19'}/></svg></button>
          <button aria-label={tr('Cài đặt','Settings')} type="button" className="hud-btn" aria-expanded={settings} onClick={() => {showMenu(false);setSettings((s) => !s)}}>⚙</button>
        </div>
        {blocked&&!muted&&<button className="hud-btn" onClick={()=>{audio.init(true);audio.startAmbience(active)}}>{tr('Chạm để bật tiếng','Tap to enable sound')}</button>}
        {settings && (
          <div className="prefs flex w-72 flex-col gap-3 border p-4 text-[1rem]" style={{maxHeight:"calc(100dvh - 125px)", overflowY:"auto",maxWidth:"calc(100vw - 32px)",accentColor:w.accent, background: "rgba(10,8,6,0.94)", borderColor: `${w.accent}55`, cursor: "default" }}>
            <label className="flex items-center justify-between gap-3">{tr('Tai nghe','Headphones')}
              <input type="checkbox" checked={headphones} onChange={e=>{setPhones(e.target.checked);audio.headphones(e.target.checked)}}/>
            </label>
            <label className="flex items-center justify-between gap-3">{tr('Hiệu ứng','Interaction')}
              <input type="range" min={0} max={1} step={.05} value={effects} onChange={e=>{setEffects(+e.target.value);audio.setMix('effects',+e.target.value)}}/>
            </label>
            <label className="flex items-center justify-between gap-3">{tr('Môi trường','Environment')}
              <input type="range" min={0} max={1} step={.05} value={background} onChange={e=>{setBackground(+e.target.value);audio.setMix('ambience',+e.target.value)}}/>
            </label>
            <label className="flex items-center justify-between gap-3">{tr('Âm lượng tổng','Master volume')}
              <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))} />
            </label>
            <label className="flex items-center justify-between gap-3">{tr('Âm thanh nền','Ambient sounds')}
              <input type="checkbox" checked={ambience} onChange={(e) => { setAmbience(e.target.checked); audio.setAmbience(e.target.checked); }} />
            </label>
            <label className="flex items-center justify-between gap-3">{tr('Chất lượng','Quality')}
              <select className="bg-black/60 px-1" disabled={cine||prepared!==active} value={profile} onChange={e=>{const v=e.target.value as Quality|"auto";choose(v);setQuality(v==="auto"?detectQuality():v)}}>
                <option value="auto">{tr('Tự động','Auto')}</option><option value="ultra">{tr('Điện ảnh','Cinematic Ultra')}</option><option value="high">{tr('Cao','High')}</option><option value="balanced">{tr('Cân bằng','Balanced')}</option><option value="performance">{tr('Hiệu năng','Performance')}</option><option value="mobile">{tr('Tương thích','Compatibility')}</option>
              </select>
            </label>
            <button className="hud-btn" onClick={()=>panel(v=>!v)}>{tr('Kiểm tra hiệu năng','Performance debug')}</button>
            {!window.treasureSnapshot&&<button className="hud-btn" onClick={()=>{setSettings(false);access()}}>{who.owner?tr('Chế độ biên tập','Editor active'):tr('Đăng nhập biên tập','Owner access')}</button>}
            <label className="flex items-center justify-between gap-3">{tr('Giảm chuyển động','Reduced motion')}
              <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />
            </label>
          </div>
        )}
      </div>

      {entered&&!cine&&fault&&<div className="hero-fault" role="alert">{vi?fault:'3D view unavailable.'}<button onClick={()=>go(target)}>{tr('Đọc nhanh','Quick read')}</button>{fault&&<button className="hud-btn" style={{pointerEvents:'auto'}} onClick={()=>{if(dir?.heroes.state==='LOST')location.reload();else again(n=>n+1)}}>{tr('Thử lại','Retry')}</button>}</div>}
      {!window.treasureSnapshot&&<Access/>}
      {dir&&<Debug dir={dir} profile={profile} visible={debug}/>}
      {/* cinematic fade-in */}
      <div className="intro absolute inset-0 z-[100] bg-black" />
    </div>
  );
}

function Arrow({ dir, color }: { dir: "left" | "right"; color: string }) {
  return (
    <svg width="38" height="14" viewBox="0 0 38 14" fill="none" stroke={color} strokeWidth="1.2">
      {dir === "left" ? (<><path d="M37 7H2" /><path d="M8 1L2 7l6 6" /></>) : (<><path d="M1 7h35" /><path d="M30 1l6 6-6 6" /></>)}
    </svg>
  );
}

