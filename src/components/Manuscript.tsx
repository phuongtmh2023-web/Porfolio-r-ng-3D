import {useEffect,useState,useRef} from 'react'
import {current as locale, revise} from '../portfolio/locale'
import {books} from '../portfolio/content'
import {ARCHIVES,type Block,type Archive,type ArchivePage} from '../content/archives'
import {request,imageUpload} from '../content/store'
import {illustrations,fit} from '../engine/ink'
import type {Book3D} from '../engine3d/book'
const uuid=()=>crypto.randomUUID()
const labels={p:'Đoạn văn',h:'Tiêu đề',quote:'Trích dẫn',note:'Chú thích',kv:'Thông tin',ul:'Danh sách',link:'Liên kết',image:'Hình ảnh',sep:'Nét phân cách'}
function fresh(t:keyof typeof labels):Block{
 const id=uuid()
 if(t==='link')return {t,id,label:'Website',value:'',href:''}
 if(t==='image')return {t,id,text:'',media:''}
 if(t==='kv')return {t,id,rows:[['','']]}
 if(t==='ul')return {t,id,items:['']}
 return {t,id,text:''}
}
export function Manuscript({book,selection,close}:{book:Book3D,selection:{page:string,block:number},close:()=>void}){
 const i=book.arch.worldIdx
 const [doc,setDoc]=useState<Archive>(()=>structuredClone(book.arch))
 const [idx,index]=useState(()=>book.view().right?.index??book.view().left?.index??0)
 const [pending,wait]=useState(true),[preview,hide]=useState(false),[dirty,mark]=useState(false)
 const [msg,say]=useState('Đang mở bản thảo…')
 const [version,head]=useState(0),[history,list]=useState<{id:number,at:number,kind:string}[]>([])
 const [selected,focus]=useState(-1)
 const live=useRef(true)
 const path='book/'+i, query='?lang='+locale()
 const current=doc.pages[idx]||doc.pages[0]
 const apply=async(a:Archive,k=idx)=>{
  await illustrations(a)
  if(!live.current||book.busy)return
  book.replace(structuredClone(a),a.pages[k]?.id)
 }
 const guard=async(fn:()=>Promise<void>)=>{
  wait(true);say('')
  try{await fn()}catch(e){say((e as Error).message)}finally{wait(false)}
 }
 useEffect(()=>{
  live.current=true
  void guard(async()=>{
   const x=await request(path+query)
   if(!live.current)return
   const a=x.document||books(locale())[i],k=Math.min(a.pages.length-1,idx)
   head(x.head);list(x.history);index(k);setDoc(structuredClone(a));await apply(a,k);say(x.kind==='draft'?'Đã mở bản nháp':'Đang xem bản công khai')
  })
  return ()=>{live.current=false}
 },[])
 useEffect(()=>{
  const k=doc.pages.findIndex(p=>p.id===selection.page)
  if(k<0)return
  index(k);hide(false);focus(selection.block)
  requestAnimationFrame(()=>{const f=document.querySelector<HTMLElement>('#field-'+selection.block)
   f?.scrollIntoView({block:'center'});f?.querySelector<HTMLElement>('input,textarea')?.focus()})
 },[selection])
 const change=(run:(a:Archive,p:ArchivePage)=>void,k=idx,move=false)=>{
  const next=structuredClone(doc);run(next,next.pages[idx]);setDoc(next);index(k);mark(true);say('Chưa lưu')
  if(move)void guard(async()=>{await apply(next,k);say('Chưa lưu')})
 }
 const update=(j:number,b:Block)=>change((_,p)=>{p.blocks[j]=b})
 const add=(mode:string)=>change(a=>{
   const p:ArchivePage=mode==='copy'?structuredClone(current):{id:uuid(),title:mode==='project'?'Dự án':'Trang mới',blocks:[fresh('p')]}
   p.id=uuid();p.blocks.forEach(b=>b.id=uuid())
   if(mode==='project'){
     p.project=true
     p.blocks.push({id:uuid(),t:'kv',rows:[['Thời gian',''],['Vai trò',''],['Công nghệ','']]},fresh('link'))
   }
   a.pages.splice(idx+1,0,p)
 },idx+1,true)
 const overflow=doc.pages.findIndex((p,k)=>fit(doc,p,k).overflow)
 const save=(action:'draft'|'publish'|'preview')=>void guard(async()=>{
  if(doc.pages.some(p=>!p.title.trim()||p.blocks.some(b=>b.t==='image'&&!b.media)))throw Error('Hãy đặt tên trang và chọn ảnh cho các khung trống.')
  if(overflow!==-1&&action!=='draft')throw Error('Hãy tách trang '+(overflow+1)+' trước khi xem hoặc xuất bản.')
  if(action==='preview'){await apply(doc);hide(true);return}
  const x=await request(path+query,{action,head:version,document:doc})
  head(x.head);list(x.history);mark(false)
  if(action==='publish')revise(i,doc)
  if(overflow<0)await apply(doc)
  say(action==='draft'?'Đã lưu bản nháp':'Đã xuất bản phiên bản '+x.head)
 })
 const leave=()=>{
   if(dirty&&!confirm('Rời mà không lưu các thay đổi?'))return
   book.replace(ARCHIVES[i],current.id);close()
 }
 const read=(id:string)=>void guard(async()=>{
   if(dirty&&!confirm('Thay nội dung chưa lưu bằng phiên bản đã chọn?'))return
   const x=await request(path+'/'+id+query)
   const a=x.document||books(locale())[i]
   setDoc(a);index(0);await apply(a,0);mark(true);say('Bản khôi phục chưa công khai. Kiểm tra rồi lưu nháp hoặc xuất bản.')
 })
 if(preview)return <button className="edit-back" onClick={()=>hide(false)}>Trở lại biên tập</button>
 return <aside className="vault editor" aria-label="Edit manuscript" onKeyDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
  <header><div className="tools"><small>EDIT MANUSCRIPT</small><button disabled={pending||book.busy} onClick={leave}>Rời</button></div>
   <div className="tools"><button disabled={pending} onClick={()=>save('draft')}>Lưu nháp</button><button disabled={pending} onClick={()=>save('preview')}>Xem trước</button>
    <button className="primary" disabled={pending||overflow>=0} onClick={()=>save('publish')}>Xuất bản</button></div>
   <p role="status">{msg}</p>{overflow>=0&&<strong>Trang {overflow+1} quá dài. Tách bớt nội dung sang trang mới.</strong>}
  </header>
  <fieldset disabled={pending}>
   <p>Chọn đoạn trên giấy hoặc chọn trang bên dưới.</p>
   <label>Tên sách · {locale().toUpperCase()}<input value={doc.title} onChange={e=>change(a=>a.title=e.target.value)}/></label>
   <label>Phụ đề<input value={doc.subtitle} onChange={e=>change(a=>a.subtitle=e.target.value)}/></label>
   <label>Mục lục<select value={idx} onChange={e=>{const k=+e.target.value;index(k);focus(-1);void guard(()=>apply(doc,k))}}>
    {doc.pages.map((p,j)=><option key={p.id} value={j}>{j+1} · {p.title}</option>)}</select></label>
   <div className="tools"><button onClick={()=>add('new')}>Thêm trang</button><button onClick={()=>add('copy')}>Nhân đôi</button>
    {i===2&&<button onClick={()=>add('project')}>Thêm dự án</button>}
    <button disabled={doc.pages.length<=1} onClick={()=>confirm('Xóa trang này khỏi bản thảo?')&&change(a=>a.pages.splice(idx,1),Math.max(0,idx-1),true)}>Xóa trang</button>
    {[-1,1].map(d=><button key={d} disabled={!doc.pages[idx+d]} onClick={()=>change(a=>a.pages.splice(idx+d,0,...a.pages.splice(idx,1)),idx+d,true)}>{d<0?'Đưa lên':'Đưa xuống'}</button>)}
   </div>
   <div id="field--1"><label>{current.project?'Tên dự án':'Tiêu đề trang'}<input value={current.title} onChange={e=>change((_,p)=>p.title=e.target.value)}/></label>
   <label>Chương<input value={current.chapter||''} onChange={e=>change((_,p)=>p.chapter=e.target.value)}/></label></div>
   {current.blocks.map((b,j)=><section key={b.id} id={'field-'+j} className={selected===j?'selected':''}>
     <div className="tools"><b>{labels[b.t]}</b><button onClick={()=>change((_,p)=>p.blocks.splice(j,1))}>Bỏ</button></div>
     {'text'in b&&<textarea aria-label={labels[b.t]} value={b.text} onChange={e=>update(j,{...b,text:e.target.value})}/>}
     {b.t==='image'&&<><input type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{const file=e.target.files?.[0];if(file)void guard(async()=>update(j,{...b,media:await imageUpload(file)}))}}/>{b.media&&<img src={'/api/media/'+b.media} alt={b.text}/>}</>}
     {b.t==='link'&&(['label','value','href'] as const).map(k=><input key={k} placeholder={{label:'Nhãn',value:'Chữ hiển thị',href:'https://, mailto: hoặc tel:+84…'}[k]} value={b[k]||''} onChange={e=>update(j,{...b,[k]:e.target.value})}/>)}
     {b.t==='ul'&&<textarea value={b.items.join('\n')} onChange={e=>update(j,{...b,items:e.target.value.split('\n')})}/>}
     {b.t==='kv'&&<>{b.rows.map((row,k)=><div key={k} className="fields">{row.map((v,m)=><input key={m} value={v} onChange={e=>{const rows=structuredClone(b.rows);rows[k][m]=e.target.value;update(j,{...b,rows})}}/>)}
     <button aria-label="Bỏ dòng" onClick={()=>update(j,{...b,rows:b.rows.filter((_,l)=>k!==l)})}>×</button></div>)}<button onClick={()=>update(j,{...b,rows:[...b.rows,['','']]})}>Thêm dòng</button></>}
     <div className="tools">
     {'text'in b&&b.t!=='image'&&<button onClick={e=>{
       const t=e.currentTarget.closest('section')!.querySelector('textarea')!,pos=t.selectionStart||Math.floor(b.text.length/2)
       change((a,p)=>{p.blocks[j]={...b,text:b.text.slice(0,pos)};a.pages.splice(idx+1,0,{title:p.title+' (tiếp)',id:uuid(),blocks:[{...b,id:uuid(),text:b.text.slice(pos)},...p.blocks.splice(j+1)]})})
     }}>Tách tại con trỏ</button>}
     <button onClick={()=>change((a,p)=>{if(!a.pages[idx+1])a.pages.push({title:'Trang mới',id:uuid(),blocks:[]});a.pages[idx+1].blocks.unshift(...p.blocks.splice(j,1))})}>Sang trang sau</button>
     {j>0&&<button onClick={()=>change((_,p)=>p.blocks.splice(j-1,0,...p.blocks.splice(j,1)))}>Lên</button>}
     </div>
   </section>)}
   <label>Thêm nội dung<select value="" onChange={e=>change((_,p)=>p.blocks.push(fresh(e.target.value as keyof typeof labels)))}>
    <option value="" disabled>Chọn loại</option>{Object.entries(labels).map(([k,n])=><option value={k} key={k}>{n}</option>)}</select></label>
   <details><summary>Lịch sử và khôi phục</summary>
    <button onClick={()=>read('seed')}>Bản ban đầu</button>
    {history.map(h=><button key={h.id} onClick={()=>read(String(h.id))}>#{h.id} · {h.kind} · {new Date(h.at).toLocaleString('vi')}</button>)}
   </details>
   <a href="/api/export" download="lost-treasures.json">Xuất dữ liệu JSON</a>
  </fieldset>
 </aside>
}
