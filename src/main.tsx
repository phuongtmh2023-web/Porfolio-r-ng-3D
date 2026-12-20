import {createRoot} from 'react-dom/client'

import './index.css'
import './vault.css'
import {Portfolio} from './Portfolio'

import {startHero,cancelHero} from './engine3d/heroes'
import {loadPublic} from './content/store'

import {waitForType} from './engine/ink'
const root=createRoot(document.getElementById('root')!)
async function start(){
 const content=Promise.all([waitForType(),loadPublic()])
 const c=document.createElement('canvas'),gl=c.getContext('webgl2')
 const can=gl&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=2560
 gl?.getExtension('WEBGL_lose_context')?.loseContext()
 if(can&&!location.hash)startHero()
 await content
 root.render(<Portfolio can={!!can}/>)
}
const vi=document.documentElement.lang!=='en'
start().catch((err)=>{cancelHero();console.error(err);root.render(<main className="simple"><h1>The Lost Treasures</h1><p>{vi?'Không tải được bản thảo hoặc phông chữ. Kiểm tra máy chủ và kết nối.':'Could not load the books or fonts. Check your connection.'}</p><button onClick={()=>location.reload()}>{vi?'Tải lại':'Retry'}</button></main>)})