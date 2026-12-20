import {useState,useEffect} from 'react'
import {request,setIdentity,useIdentity} from '../content/store'
export function Access(){
 const who=useIdentity()
 const [reveal,show]=useState(false),[waiting,pause]=useState(false)
 const openVault=()=>{notify('');show(false);set(true)}
 const [open,set]=useState(false),[msg,notify]=useState('')
 useEffect(()=>{const start=openVault
 window.addEventListener('archivist',start)
 if(location.search.includes('archivist')){history.replaceState({},'',location.pathname);start()}
 return ()=>window.removeEventListener('archivist',start)},[])
 if(!open)return null
 return <div className="vault-modal" onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')set(false)}}>
 <form className="vault" role="dialog" aria-label="Owner access" onSubmit={async e=>{
   e.preventDefault()
   if(waiting||who.owner||!who.signed)return
   const form=e.currentTarget
   pause(true);notify('Đang xác nhận…')
   try{
     const body=who.activation?{key:new FormData(form).get('key')}:{provider:true}
     setIdentity(await request('login',body))
     form.reset();show(false);set(false)
   }catch(err){
     form.reset();show(false)
     notify((err as Error).message.includes('thử lại sau')?'Vui lòng thử lại sau 10 phút.':'Không thể đăng nhập. Vui lòng kiểm tra lại.')
   }finally{pause(false)}
 }}>
 <div className="tools"><small>THE LOST TREASURES</small><button type="button" onClick={()=>set(false)}>Đóng</button></div>
 <h2>{who.owner?'Owner mode active':'Owner access'}</h2>
 {who.owner?<><p>Mở sách rồi chọn Edit manuscript để sửa nội dung, lưu nháp, xem trước và xuất bản. Đăng xuất khi dùng xong máy chung.</p><button type="button" onClick={async()=>{
 await request('logout',{});location.assign(who.hosted?'/signout-with-chatgpt?return_to=/':'/')
 }}>Đăng xuất</button></>:who.hosted&&!who.signed?
 <><p>Đăng nhập bằng tài khoản ChatGPT của chủ sở hữu, sau đó nhập mã PIN để chỉnh sửa cả năm cuốn sách.</p>
 <a className="owner-signin" href="/signin-with-chatgpt?return_to=%2F%3Farchivist" target="_top">Đăng nhập với ChatGPT</a></>:!who.configured?<p>Chưa thể mở kho bản thảo.</p>:<>
 {who.activation&&<>
 <p>{who.pin?(who.hosted?'Nhập mã PIN gồm 6 chữ số. Lần mở kho đầu tiên sẽ liên kết quyền sửa sách với tài khoản ChatGPT này.':'Nhập mã PIN gồm 6 chữ số để sửa sách.'):who.hosted?'Lần đầu, nhập mã kích hoạt riêng để liên kết tài khoản ChatGPT hiện tại. Những lần sau chỉ cần đăng nhập ChatGPT.':'Nhập mã riêng của máy chủ cục bộ.'}</p>
 <label>{who.pin?'Mã PIN':who.hosted?'Mã kích hoạt một lần':'Mã truy cập'}<input required type={reveal?'text':'password'} name="key" inputMode={who.pin?'numeric':undefined} maxLength={who.pin?6:undefined} pattern={who.pin?'[0-9]{6}':undefined} spellCheck={false} autoComplete="one-time-code" /></label>
 <button type="button" aria-pressed={reveal} onClick={()=>show(!reveal)}>{reveal?'Ẩn mã':'Hiện mã'}</button></>}
 <button disabled={waiting} className="primary">{who.hosted&&!who.activation?'Đăng nhập':'Mở kho bản thảo'}</button>
 {who.hosted&&<a target="_top" href="/signout-with-chatgpt?return_to=%2F%3Farchivist">Đổi tài khoản</a>}
 </>}
 {who.hosted&&<p><a target="_blank" rel="noopener noreferrer" href="https://help.openai.com/en/articles/4936828-resetting-or-changing-your-chatgpt-password">Đổi hoặc đặt lại mật khẩu ChatGPT</a></p>}
 <p role="status">{msg}</p>
 </form></div>
}
