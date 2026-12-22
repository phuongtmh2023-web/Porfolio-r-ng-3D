const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-accelerated-2d-canvas','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await b.newPage({offline:true,viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
const failures=[]
p.on('pageerror',e=>{console.log(e.message.slice(0,250));failures.push(e.message.slice(0,250))})
p.on('request',r=>{if(/^https?:/.test(r.url())){failures.push(new URL(r.url()).pathname);console.log('network!',failures.at(-1))}})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))})
p.setDefaultTimeout(240000)
const shot=async name=>{if(process.env.QA_OUT){fs.mkdirSync(process.env.QA_OUT,{recursive:true});await p.screenshot({path:process.env.QA_OUT+'/offline-'+name+'.png',timeout:90000})}}
const click=sel=>p.evaluate(sel=>{const b=document.querySelector(sel);if(!b||b.disabled)throw Error(sel);b.click()},sel)
try{
 await p.goto(pathToFileURL('dist/Tran-Minh-Phuong-V25.0.html').href,{waitUntil:'domcontentloaded'})
 const meta=await p.evaluate(async()=>{
 const pics=Object.entries(treasureSnapshot.assets).filter(([name])=>name.startsWith('albums/'))
 for(let [,url] of pics){const image=new Image;image.src=url;await image.decode();if(!image.width)throw Error('empty')}
 return [document.querySelector('meta[name=version]').content,pics.length,Object.keys(treasureAudio).length]})
 console.log('decoded',meta)
 assert.deepEqual(meta,['25.0',38,111])
 const ready='.pt-method button:first-child:not(:disabled)'
 await p.waitForSelector(ready)
 console.log('ready',await p.evaluate(()=>[performance.now(),document.querySelector('[data-tide]')?.dataset.tide,document.querySelector('.pt-method').innerText]))
 await shot('idle')
 await click(ready)
 await p.waitForSelector('.reader-hud')
 console.log('opened',await p.evaluate(()=>[performance.now(),document.querySelector('.reader-hud').innerText]))
 await shot('book')
 const count=()=>p.locator('.reader-count').textContent()
 const first=await count()
 await click('.reader-hud > button:nth-of-type(2)')
 await p.waitForFunction(first=>document.querySelector('.reader-count').textContent!==first&&!document.querySelector('.reader-hud > button').disabled,first)
 const second=await count()
 console.log('turned',first,second)
 await click('.zoom > button:last-child')
 await p.waitForFunction(()=>parseInt(document.querySelector('.zoom > button:nth-child(2)').textContent)>115)
 await shot('zoom')
 await click('.zoom > button:nth-child(2)')
 await p.waitForFunction(()=>parseInt(document.querySelector('.zoom > button:nth-child(2)').textContent)===100)
 await click('.reader-hud > button')
 await p.waitForFunction(first=>document.querySelector('.reader-count').textContent===first&&!document.querySelector('.reader-hud > button:nth-of-type(2)').disabled,first)
 console.log('zoom reset returned')
 await click('.reader-hud > button:last-child')
 await p.waitForSelector('.reader-hud',{state:'hidden'})
 await p.waitForSelector(ready)
 console.log('closed',failures);assert.deepEqual(failures,[])
} catch(e){console.log(String(e).slice(0,500));await shot('error');process.exitCode=1}
finally{await b.close()}
})()
