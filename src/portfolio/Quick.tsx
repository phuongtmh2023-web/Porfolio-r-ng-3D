import {resolveThumb,thumbnail,retryURL} from './thumbnails'
import { useEffect,useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Archive, ArchivePage, Block } from '../content/archives'
import { address, events, menus, slugs, type EventProfile, type Lang, type Photo } from './content'
import './quick.css'

type Props = {
  lang: Lang
  world: number
  page: string
  go: (world:number, page?:string) => void
  photo: (eventId:string, index:number) => void
  close: () => void
  language: () => void
  open3d?: () => void
  archives: Archive[]
}

const slugOf = (id:string) => id.replace(/-photos$/, '')
const pageFor = (a:Archive,id:string) => a.pages.find(p => p.id===id)
const paragraphs = (page?:ArchivePage) => page?.blocks.filter(b => b.t==='p').map(b => b.text).join(' ')
const roleOf = (page?:ArchivePage) => page?.blocks.find(b=>b.t==='h')?.text

function Link({world, page='', go, children, className, active}:{
  world:number, page?:string, go:Props['go'], children:ReactNode, className?:string, active?:boolean
}) {
  return <a href={address(world,page)} className={className} aria-current={active?'page':undefined}
    onClick={e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return
      e.preventDefault()
      go(world,page)
    }}>{children}</a>
}

function Picture({item,lang,onOpen}:{item:Photo,lang:Lang,onOpen:()=>void}) {
  const [error,fail] = useState(false)
  const [attempt,retry] = useState(0)
  const [resolved,show]=useState<{path:string,src:string}>()
  const path=item.thumb
  const src=resolved?.path===path?resolved.src:thumbnail(path)
  useEffect(()=>{
    let live=true
    fail(false)
    void resolveThumb(path).then(url=>{if(live)show({path,src:url})})
    return ()=>{live=false}
  },[path,attempt])
  const caption=item.caption[lang]
  const name=(lang==='vi'?'Mở ảnh':'Open image')+' — '+caption
  return <button type="button" className="fq-picture" aria-label={error?(lang==='vi'?'Thử tải lại ảnh':'Retry image'):name}
    aria-haspopup={error?undefined:'dialog'} data-image={item.imageId}
    onClick={e=>{
      e.stopPropagation()
      if(error){fail(false);retry(n=>n+1);return}
      e.currentTarget.focus({preventScroll:true})
      onOpen()
    }}>
    {error ? <span className="fq-retry">{lang==='vi'?'Thử tải lại ảnh':'Retry image'}</span> :
      <>{src&&<img key={item.imageId+attempt} src={src} width={item.width} height={item.height}
        alt={caption} decoding="async" onError={e=>{
          if(!window.treasureSnapshot&&!e.currentTarget.dataset.retry){
            e.currentTarget.dataset.retry='1'
            e.currentTarget.src=retryURL(path,attempt+1)
          }else fail(true)
        }} />}
        <span className="fq-lens" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
            <circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6M10 7v6"/>
          </svg>
        </span></>}
  </button>
}

function Mail({value,href,label,lang}:{value:string,href:string,label:string,lang:Lang}) {
  const [result,set] = useState<'copied'|'manual'|null>(null)
  const text = useRef<HTMLSpanElement>(null)
  const vi=lang==='vi'
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      set('copied')
    } catch {
      const el=text.current
      if(el) {
        const selection=window.getSelection()
        const range=document.createRange()
        range.selectNodeContents(el)
        selection?.removeAllRanges()
        selection?.addRange(range)
      }
      set('manual')
    }
  }
  return <div className="fq-mail">
    <span ref={text}>{value}</span>
    <div className="fq-actions">
      <a className="fq-primary" href={href}>{label}</a>
      <button onClick={copy}>{vi?'Sao chép email':'Copy email'}</button>
    </div>
    <small role="status">
      {result==='copied'&&(vi?'Đã sao chép':'Copied')}
      {result==='manual'&&(vi?'Vui lòng sao chép địa chỉ đã chọn.':'Please copy the selected email address.')}
    </small>
  </div>
}

function Text({blocks,go,lang}:{blocks:Block[],go:Props['go'],lang:Lang}) {
  return <div className="fq-text">
    {blocks.map((b,i)=>{
      const key=b.id??i
      switch (b.t) {
        case 'h': return <h3 key={key}>{b.text}</h3>
        case 'p': return <p key={key}>{b.text}</p>
        case 'quote': return <blockquote key={key}>{b.text}</blockquote>
        case 'note': return <p className="fq-note" key={key}>{b.text}</p>
        case 'sep': return <hr key={key} />
        case 'ul': return <ul key={key}>{b.items.map((line,k)=><li key={k}>{line}</li>)}</ul>
        case 'kv': return <dl key={key}>{b.rows.map(([term,value],k)=>
          <div key={k}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
        case 'link': {
          if(b.href?.startsWith('#')){
            const [book,page]=b.href.slice(1).split('/')
            const ix = slugs.indexOf(book)
            if(ix>=0)return <Link key={key} className="fq-relation" go={go} world={ix} page={page}>{b.value}</Link>
          }
          if(b.href&&/^tel:\+[1-9]\d{7,14}$/.test(b.href))return <a key={key} className="fq-phone" href={b.href}>
            <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4q0-2 2-2h3l2 6-2.5 2.4q2 4.2 6.1 6.1L16 14l6 2v3q0 2-2 2C11 21 3 13 3 4Z"/>
            </svg>
            <span>{b.label}</span><strong dir="ltr">{b.value}</strong>
          </a>
          if(b.href?.startsWith('mailto:'))return <Mail key={key} lang={lang} value={b.value} href={b.href} label={b.label} />
          if(b.href&&/^https?:\/\//i.test(b.href))return <a key={key} className="fq-relation" href={b.href} rel="noreferrer" target="_blank">{b.label} · {b.value}</a>
          return <p key={key}>{b.label} · {b.value}</p>
        }
        case 'image': {
          if(events.some(ev=>ev.eventId===b.media))return null
          const source=window.treasureSnapshot?.media[b.media]??'/api/media/'+encodeURIComponent(b.media)
          return <figure key={key}><img src={source} alt={b.text}/><figcaption>{b.text}</figcaption></figure>
        }
      }
    })}
  </div>
}

// An engraved compass on the journal, kept separate from the text and controls.
function Compass() {
  return <svg className="fq-compass" aria-hidden="true" viewBox="-65 -65 130 130" fill="none" stroke="currentColor">
    <circle r="49"/><circle r="46" strokeWidth=".5"/><circle r="40"/>
    <circle r="43" strokeWidth="3" strokeDasharray=".8 2.95"/>
    {[0,90,180,270].map(angle=><g key={angle} transform={'rotate('+angle+')'}>
      <path d="M-8 -8L0 -61 8 -8 33 -33 8 -1 0 0Z" strokeWidth=".9"/>
      <path d="M0 -61V0L8 -8ZM8 -8L33 -33 8 -1Z" fill="currentColor" stroke="none"/>
    </g>)}
    <circle r="6" fill="#f0dfbb"/><circle r="3"/>
  </svg>
}

function keepFocus(e:KeyboardEvent<HTMLElement>) {
  if(e.key!=='Tab')return
  const list=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')).filter(el=>el.getClientRects().length)
  const first=list[0], last=list[list.length-1]
  if(!first)return
  if(e.shiftKey&&(e.target===first||e.target===e.currentTarget)){e.preventDefault();last.focus()}
  if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus()}
}

export function Quick({lang,world,page,go,photo,close,language,open3d,archives}:Props) {
  const vi=lang==='vi'
  const book=archives[world]
  const first=book.pages[0]
  const root=useRef<HTMLElement>(null)
  const [nav,setNav]=useState(false)
  const group=events.filter(e=>e.archiveId===book.id)
  const entry=group.find(e=>e.eventId===slugOf(page))
  const selected=pageFor(book,entry?.eventId||page)??first
  const currentWorld=(a:EventProfile)=>archives.findIndex(b=>b.id===a.archiveId)
  const next=entry?events[(events.indexOf(entry)+1)%events.length]:undefined
  const contents=vi?'Về mục lục':'Back to contents'
  const toc=vi?'Mục lục':'Contents'
  const readMode=vi?'Đọc nhanh':'Quick read'
  const turn:Props['go']=(w,id)=>{
    setNav(false)
    go(w,id)
  }
  const show=(p:ArchivePage)=><Text blocks={p.blocks} go={turn} lang={lang}/>
  const heading=(title:string)=><h1>{title}</h1>

  // Deliberately leave focus and scroll intact when translating or inspecting a photograph.
  useLayoutEffect(()=>{
    const el=root.current
    if(!el)return
    el.scrollTop=0
    el.focus({preventScroll:true})
    setNav(false)
  },[world,page])

  function card(ev:EventProfile) {
    const copy=ev.content[lang]
    const article=pageFor(book,ev.eventId)
    const body=paragraphs(article)
    const summary=body&&body!==copy.body?body:copy.summary
    return <article className="fq-story" key={ev.eventId}>
      {ev.gallery[0]&&<Picture key={ev.gallery[0].imageId} item={ev.gallery[0]} lang={lang} onOpen={()=>photo(ev.eventId,0)} />}
      <Link go={turn} world={world} page={ev.eventId}>
        <h2>{article?.title||copy.title}</h2>
        <span>{roleOf(article)||copy.role}</span>
        <p>{summary}</p>
      </Link>
    </article>
  }

  function spread() {
    if(entry&&next) {
      const album=pageFor(book,entry.eventId+'-photos')
      return <>
        <article className="fq-leaf fq-profile">
          <Link go={turn} world={world} className="fq-kicker">{book.title}</Link>
          {heading(selected.title)}
          {show(selected)}
        </article>
        <article className="fq-leaf fq-plates">
          <h2 className="fq-kicker">{album?.title || (vi?'Bộ ảnh':'Gallery')} · {entry.gallery.length}</h2>
          <div className="fq-gallery" data-count={entry.gallery.length}>
            {entry.gallery.map((item,k)=>
              <figure key={item.imageId}>
                <Picture key={item.imageId} item={item} lang={lang} onOpen={()=>photo(entry.eventId,k)} />
                <figcaption>{item.caption[lang]}</figcaption>
              </figure>)}
          </div>
          {album&&show(album)}
        </article>
        <nav className="fq-bottom" aria-label={vi?'Điều hướng hồ sơ':'Profile navigation'}>
          <Link go={turn} world={world}>{contents}</Link>
          <Link go={turn} world={currentWorld(next)} page={next.eventId} className="fq-primary">{vi?'Hồ sơ tiếp theo':'Next profile'}</Link>
          <Link go={turn} world={4}>{menus[lang][4]}</Link>
        </nav>
      </>
    }
    if(group.length&&!entry&&selected===first) {
      const academic=world===3
      return <>
        <article className="fq-leaf fq-directory">
          <span className="fq-kicker">{toc}</span>
          {heading(book.title)}
          {academic ? <div className="fq-group">
            <h2>{first.title}</h2>
            <Text blocks={first.blocks.filter(b=>b.t!=='link')} go={turn} lang={lang}/>
          </div> : group.slice(0,2).map(card)}
        </article>
        <article className="fq-leaf fq-directory fq-continued">
          {academic?group.map(card):group.slice(2).map(card)}
        </article>
      </>
    }
    if(world===1) {
      const jobIndex=book.pages.indexOf(selected)
      return <>
        <article className="fq-leaf fq-jobs">
          <span className="fq-kicker">{toc}</span>
          {heading(book.title)}
          <nav aria-label={toc}>
            {book.pages.map(job=>
              <Link key={job.id} world={1} go={turn} page={job.id} active={selected===job}>
                <strong>{job.title}</strong><span>{roleOf(job)}</span>
              </Link>
            )}
          </nav>
        </article>
        <article className="fq-leaf fq-job" id="fq-experience">
          <Link go={turn} world={1} className="fq-kicker">{book.title}</Link>
          <h2>{selected.title}</h2>
          {show(selected)}
          <nav className="fq-actions">
            <Link go={turn} world={1} className="fq-index-back">{contents}</Link>
            {jobIndex<book.pages.length-1?<Link go={turn} className="fq-primary" world={1} page={book.pages[jobIndex+1].id}>
              {vi?'Kinh nghiệm tiếp theo':'Next position'}</Link>:
              <Link go={turn} className="fq-primary" world={2}>{vi?'Xem sự kiện':'View events'}</Link>}
          </nav>
        </article>
      </>
    }
    if(world===0&&book.pages.length>=2&&book.pages.indexOf(selected)<2) return <>
      <article className="fq-leaf fq-journal">
        <span className="fq-kicker">{book.title}</span>
        {heading(first.title)}
        {show(first)}
        <Compass/>
        <Link go={turn} world={0} page={book.pages[1].id} className="fq-next-page fq-primary">{book.pages[1].title}</Link>
      </article>
      <article className="fq-leaf fq-process">
        <Link go={turn} world={0} className="fq-kicker">{book.title}</Link>
        <h2>{book.pages[1].title}</h2>
        {show(book.pages[1])}
      </article>
    </>
    return <article className="fq-leaf fq-letter">
      <span className="fq-kicker">{book.title}</span>
      {heading(selected.title)}
      {show(selected)}
    </article>
  }
  const mode=world===4 || (group.length&&!entry&&selected!==first) || (world===0&&(book.pages.length<2||book.pages.indexOf(selected)>1))
    ?'letter':entry?'profile':slugs[world]
  return <section className="folio-quick" ref={root} role="dialog" tabIndex={-1} aria-modal="true"
    aria-label={readMode+' · '+book.title} lang={lang} onKeyDown={keepFocus}
    data-world={world} data-mode={mode} data-details={!!page&&!(world===0&&selected===first)}>
    <div className="fq-toolbar">
      <button className="fq-menu" onClick={()=>setNav(v=>!v)} aria-expanded={nav}
        aria-controls="fq-navigation" aria-label={vi?'Chọn sách':'Choose book'}>
        <svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M3 5H21M3 12H21M3 19H21"/>
        </svg>
      </button>
      <nav id="fq-navigation" className="fq-nav" data-open={nav} aria-label={vi?'Chọn sách':'Choose book'}>
        {menus[lang].map((name,i)=><Link key={i} go={turn} world={i} active={i===world}>{name}</Link>)}
      </nav>
      <div className="fq-tools">
        {open3d&&<button className="fq-open" onClick={open3d}>{vi?'Mở sách':'Open book'}</button>}
        <button data-testid="quick-lang" className="fq-lang" onClick={language} aria-label={vi?'Đổi sang tiếng Anh':'Switch to Vietnamese'}>
          <span data-selected={vi}>VI</span> / <span data-selected={!vi}>EN</span>
        </button>
        <button className="fq-close" onClick={close} aria-label={vi?'Đóng':'Close'}>
          <svg viewBox="0 0 24 24" width="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5 5L19 19M19 5L5 19"/></svg>
        </button>
      </div>
    </div>
    <div className="fq-desk" onClick={()=>nav&&setNav(false)}>
      <div className="fq-volume">{spread()}</div>
    </div>
  </section>
}
