import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Director } from "../engine/director";
import {useIdentity} from "../content/store";
import {Manuscript} from "./Manuscript";
import type { PageSpec } from "../engine/paper";
import { type Block } from "../content/archives";
import { audio } from "../engine/audio";
import { WORLDS } from "../data";

import type { Book3D } from '../engine3d/book'
import type { Zone } from '../engine/ink'
import { events, slugs, type Lang } from '../portfolio/content'
import './reader.css'

/** split text into plain / [placeholder] runs (depth aware) */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let depth = 0, buf = "", k = 0;
  const flush = (ph: boolean) => {
    if (!buf) return;
    out.push(ph ? <span key={k++} className="ph">{buf}</span> : <span key={k++}>{buf}</span>);
    buf = "";
  };
  for (const ch of text) {
    if (ch === "[") { if (depth === 0) flush(false); depth++; buf += ch; }
    else if (ch === "]") { buf += ch; depth = Math.max(0, depth - 1); if (depth === 0) flush(true); }
    else buf += ch;
  }
  flush(depth > 0);
  return out;
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "p": return <p key={i} className="pg-p">{inline(b.text)}</p>;
          case "h": return <h3 key={i} className="pg-h">{inline(b.text)}</h3>;
          case "ul": return <ul key={i} className="pg-ul">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>;
          case "kv": return <dl key={i} className="pg-kv">{b.rows.map(([k, v], j) => <div key={j}><dt>{k}</dt><dd>{inline(v)}</dd></div>)}</dl>;
          case "link": return <dl key={i} className="pg-kv"><div><dt>{b.label}</dt><dd>{b.href ? <a href={b.href} target="_blank" rel="noreferrer">{b.value}</a> : inline(b.value)}</dd></div></dl>;
          case "quote": return <blockquote key={i} className="pg-q">{inline(b.text)}</blockquote>;
          case "note": return <p key={i} className="pg-note">{inline(b.text)}</p>;
          case "sep": return <div key={i} className="pg-sep" aria-hidden />;
        }
      })}
    </>
  );
}

type Props={
  director:Director
  world:number
  quality?:string
  lang:Lang
  language:()=>void
  go:(world:number,page?:string)=>void
  photo:(eventId:string,index:number)=>void
  focusPage:string
  position:(page:string)=>void
  onClose:()=>void
}
const photoHit=(z:Zone):z is Zone & {eventId:string,photo:number}=>!!z.eventId&&typeof z.photo==='number'
const sides=['left','right'] as const
const blocked=()=>document.querySelector('dialog[open],.folio-quick')!==null
const turnFor=(index:number,single:boolean)=>single?index+2:Math.floor((index+1)/2)+1

/** Match the same four projected corners as the ink layer. Only live
 * album leaves need frame tracking. Nothing is added to the scene graph. */
function GalleryTargets({book,side,page,lang,photo,zoom}:{
  book:Book3D,side:'left'|'right',page:string,lang:Lang,photo:Props['photo'],
  zoom:(dy:number,x:number,y:number)=>void
}){
  const layer=useRef<HTMLDivElement>(null)
  const zones=book.zones.get(page)?.filter(photoHit)??[]
  const wheel=useRef(zoom)
  wheel.current=zoom
  useLayoutEffect(()=>{
    const box=layer.current
    if(!box||!zones.length)return
    let frame=0,last=''
    const tick=()=>{
      const v=book.view(),r=v.rects[side]
      box.hidden=!!(v.busy||v[side]?.id!==page||!r||!r.m||r.w<1||r.h<1)
      if(r?.m&&!box.hidden&&r.m!==last){
        box.style.width=r.w+'px'
        box.style.height=r.h+'px'
        box.style.transform=r.m
        last=r.m
      }
      frame=requestAnimationFrame(tick)
    }
    // An offscreen hit area must not receive keyboard focus after panning.
    const observer=new IntersectionObserver(entries=>{
      for(const e of entries) (e.target as HTMLButtonElement).disabled=!e.isIntersecting
    })
    box.querySelectorAll('button').forEach(el=>observer.observe(el))
    const onWheel=(e:WheelEvent)=>{
      if(e.ctrlKey||blocked())return
      e.preventDefault();e.stopPropagation()
      wheel.current(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?600:1),e.clientX,e.clientY)
    }
    box.addEventListener('wheel',onWheel,{passive:false})
    tick()
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();box.removeEventListener('wheel',onWheel)}
  },[book,page,side,zones.length])
  if(!zones.length)return null
  return <div ref={layer} className="reader-album-plane" data-side={side}>
    {zones.map(z=>{
      const item=events.find(ev=>ev.eventId===z.eventId)?.gallery[z.photo]
      if(!item)return null
      const x=z.x??100,right=z.right??900
      return <button key={item.imageId} data-image={item.imageId} aria-haspopup="dialog"
        aria-label={(lang==='vi'?'Mở ảnh':'Open image')+' — '+item.caption[lang]}
        style={{left:x/10+'%',top:z.y/14+'%',width:(right-x)/10+'%',height:(z.end-z.y)/14+'%'}}
        onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()}
        onClick={e=>{
          e.stopPropagation()
          if(book.busy||blocked()||book.view()[side]?.id!==page)return
          e.currentTarget.focus({preventScroll:true})
          photo(z.eventId,z.photo)
        }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6M10 7v6"/>
        </svg>
      </button>
    })}
  </div>
}

export function Reader({director,world,onClose,lang,language,go,photo,focusPage,position}:Props) {
  const book=director.book,o=director.stage.optics,arch=book.arch
  const who=useIdentity(),w=WORLDS[world],vi=lang==='vi'
  const [view,update]=useState(()=>book.view())
  const [showToc,toc]=useState(false),[editing,edit]=useState(false)
  const [zoom,magnify]=useState(1)
  const [selection,select]=useState({page:'',block:-1})
  const initialized=useRef(false)
  const preferred=useRef(focusPage)
  const notified=useRef<string|undefined>(undefined)
  const [jumping,transit]=useState(false)
  const busy=view.busy||jumping
  const entries=[view.left,view.right].filter((s):s is PageSpec=>!!s&&!!s.page)
  const current=(entries.find(s=>s.id===preferred.current)??entries[0])?.id??''
  const entry=events.find(ev=>ev.eventId===current.replace(/-photos$/,''))
  const next=entry?events[(events.indexOf(entry)+1)%events.length]:undefined
  const jump=(i:number)=>{
    if(book.busy||jumping)return
    toc(false)
    preferred.current=arch.pages[i]?.id??''
    transit(true)
    void book.jumpTo(i<0?1:turnFor(i,view.single)).finally(()=>transit(false))
  }
  useLayoutEffect(()=>book.on(update),[book])
  useEffect(()=>{
    if(busy||!view.open||editing||book.busy)return
    if(!initialized.current){
      initialized.current=true
      const index=arch.pages.findIndex(p=>p.id===focusPage)
      if(index>=0&&view.t!==turnFor(index,view.single)){
        jump(index)
        return
      }
    }
    if(notified.current!==current){
      notified.current=current
      position(current)
    }
  })
  useEffect(()=>{const id=setInterval(()=>magnify(Math.round(o.targetZoom*100)/100),125);return ()=>clearInterval(id)},[o])
  useEffect(()=>{
    o.onTap=(side,x,y)=>{
      const s=book.view()[side]
      if(!s||x<.045||x>.96||busy||blocked())return
      if(showToc){toc(false);return}
      const hit=book.zones.get(s.id)?.find(z=>y>=z.y-7&&y<=z.end+6&&
        x*1000>=(z.x??0)&&x*1000<=(z.right??1000))
      if(editing&&s.page){select({page:s.id,block:hit?.block??-1});return}
      if(hit?.jump!==undefined){jump(hit.jump);return}
      if(hit?.href?.startsWith('#')){
        const [slug,target]=hit.href.slice(1).split('/')
        const dest=slugs.indexOf(slug)
        if(dest===world&&target&&arch.pages.some(p=>p.id===target))jump(arch.pages.findIndex(p=>p.id===target))
        else if(dest>=0)go(dest,target)
        return
      }
      if(hit?.href&&/^tel:\+[1-9]\d{7,14}$/.test(hit.href)){location.assign(hit.href);return}
      if(hit?.href&&/^(https?:|mailto:)/i.test(hit.href))window.open(hit.href,'_blank','noopener,noreferrer')
    }
    const key=(e:KeyboardEvent)=>{
      if(blocked()||editing||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||
        (e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable],.vault,.prefs')))return
      if(e.key==='Escape'&&showToc){e.preventDefault();e.stopImmediatePropagation();toc(false);return}
      if(busy||book.busy)return
      const act:Record<string,()=>void>={
        ArrowRight:()=>book.next(),PageDown:()=>book.next(),ArrowLeft:()=>book.prev(),PageUp:()=>book.prev(),
        Home:()=>jump(-1),End:()=>jump(arch.pages.length-1),t:()=>toc(x=>!x),
        '+':()=>o.zoom(o.targetZoom+.25),'-':()=>o.zoom(o.targetZoom-.25),'0':()=>o.reset()
      }
      if(act[e.key]){e.preventDefault();if(e.key!=='t')toc(false);act[e.key]()}
    }
    window.addEventListener('keydown',key,true)
    return ()=>{window.removeEventListener('keydown',key,true);o.onTap=undefined}
  })
  useEffect(()=>{book.editing=editing;return ()=>{book.editing=false}},[editing,book])
  const end=view.N-(view.single?1:0)
  const tocText=vi?'Mục lục':'Contents'
  const folios=entries.flatMap(s=>s.folio?[s.folio]:[]).join('–')
  const quick=vi?'Đọc nhanh':'Quick read'
  const reset=vi?'Đặt lại góc nhìn':'Reset view'
  const editLabel=vi?'Sửa bản thảo':'Edit manuscript'
  const startEdit=()=>{toc(false);edit(true)}
  const openNext=()=>{
    if(!next)return
    const index=arch.pages.findIndex(p=>p.id===next.eventId)
    if(index>=0)jump(index)
    else go(world===2?3:2,next.eventId)
  }
  return <section className="reader-root folio-reader" role="dialog" aria-label={arch.title} lang={lang}>
    <div className="sr-only" aria-live="polite">{!busy&&entries.map(s=>s.page?<article key={s.id}><h2>{s.page.title}</h2><Blocks blocks={s.page.blocks}/></article>:null)}</div>
    {!busy&&!editing&&!showToc&&sides.map(side=>{
      const s=view[side]
      return s?.page?<GalleryTargets key={s.id} book={book} side={side} page={s.id} photo={photo} lang={lang}
        zoom={(dy,x,y)=>o.zoom(o.targetZoom*Math.exp(-Math.max(-180,Math.min(180,dy))*.00146),x,y)} />:null
    })}
    <div className="reader-title" style={{color:w.accent}}>{arch.title}</div>
    {!editing&&<div className="reader-switches">
      <button disabled={busy} data-testid="reader-lang" aria-label={vi?'Đổi sang tiếng Anh':'Switch to Vietnamese'} onClick={language}>
        <span data-selected={vi}>VI</span> / <span data-selected={!vi}>EN</span>
      </button>
      <button disabled={busy} onClick={()=>go(world,current)}>{quick}</button>
    </div>}
    <div className="reader-hud" style={{borderColor:w.accent+'66'}} onPointerDown={e=>e.stopPropagation()}>
      <button aria-label={vi?'Trang trước':'Previous page'} disabled={busy||view.t<=1} onClick={()=>{toc(false);book.prev()}}>{vi?'Trước':'Prev'}</button>
      <span className="reader-count">{folios?folios+' / '+arch.pages.length:tocText}</span>
      <button aria-label={vi?'Trang sau':'Next page'} disabled={busy||view.t>=end} onClick={()=>{toc(false);book.next()}}>{vi?'Sau':'Next'}</button>
      <button aria-expanded={showToc} aria-label={entry?(vi?'Về mục lục':'Back to contents'):tocText} onClick={()=>{audio.uiTick();toc(!showToc)}}>{tocText}</button>
      <div className="reader-extra">
        <div className="zoom">
          <button aria-label={vi?'Thu nhỏ':'Zoom out'} onClick={()=>o.zoom(o.targetZoom-.25)}>−</button>
          <button aria-label={reset} title={reset} onClick={()=>o.reset()}>{Math.round(zoom*100)}%</button>
          <button aria-label={vi?'Phóng to':'Zoom in'} onClick={()=>o.zoom(o.targetZoom+.25)}>+</button>
        </div>
        {next&&!editing&&<button className="reader-next" disabled={busy} onClick={openNext}>{vi?'Hồ sơ tiếp theo':'Next profile'}</button>}
        {!editing&&world!==4&&<button disabled={busy} onClick={()=>go(4)}>{vi?'Liên hệ':'Contact'}</button>}
      </div>
      {who.owner&&!editing&&<button className="reader-edit" disabled={busy} onClick={startEdit}>{editLabel}</button>}
      <button onClick={onClose} disabled={editing}>{vi?'Đóng sách':'Close book'}</button>
    </div>
    {showToc&&<nav className="reader-toc" aria-label={tocText} style={{borderColor:w.accent+'66'}}>
      <button disabled={busy} onClick={()=>jump(-1)}>{tocText}</button>
      {arch.pages.map((p,i)=>{
        const album=p.id.endsWith('-photos')
        if(!view.single&&album)return null
        const label=album?(pageForAlbum(p.id,arch.pages)+' · '+p.title):p.title
        return <button disabled={busy} key={p.id} aria-current={entries.some(s=>s.id===p.id)?'page':undefined}
          onClick={()=>jump(i)}>{String(i+1).padStart(2,'0')} · {label}</button>
      })}
      {who.owner&&!editing&&<button className="reader-mobile-edit" disabled={busy} onClick={startEdit}>{editLabel}</button>}
    </nav>}
    {editing&&<Manuscript book={book} selection={selection} close={()=>edit(false)} />}
  </section>
}

function pageForAlbum(id:string,pages:{title:string,id:string}[]){
  return pages.find(p=>p.id===id.replace(/-photos$/,''))?.title??''
}
