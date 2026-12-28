const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url'),fs=require('node:fs')
const out=process.env.QA_OUT||'dist/portraits'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 try{
 const p=await b.newPage({offline:true,viewport:{width:880,height:520},reducedMotion:'reduce'})
 p.on('pageerror',e=>console.error(e.message.slice(0,140)))
 for(const kind of process.argv.slice(2)){
  await p.goto(pathToFileURL('dist/labs/creature-lab.html').href+'?kind='+kind)
  await p.waitForSelector('body[data-ready]',{timeout:60000})
  async function shot(suffix=''){
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   await p.screenshot({path:out+'/'+kind+suffix+'.jpg',quality:95})
  }
  await shot()
  if(await p.locator('#head').isVisible()){await p.locator('#head').click();await shot('-face')}
 }
 }finally{await b.close()}
})()
