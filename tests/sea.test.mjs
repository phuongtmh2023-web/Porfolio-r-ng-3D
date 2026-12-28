import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Ocean,projectDepth,projectX,drafts,horizon,weather,maxImpacts} from '../src/engine/ocean.ts'
const advance=(s,hz,seconds,i=0)=>{for(let n=0;n<=seconds*hz;n++)s.advance(i,n*1000/hz)}
test('Deck pose is stable across display rates and does not integrate twice per frame',()=>{
 const a=new Ocean(),b=new Ocean()
 advance(a,120,8);advance(b,30,8)
 const h={...a.hull};a.advance(0,8000)
 assert.deepEqual(a.hull,h)
 for(const k of Object.keys(h))assert.ok(Math.abs(h[k]-b.hull[k])<.002,k)
 const t=a.time;a.advance(0,80000);assert.ok(a.time-t<=.101)
})
test('A disturbance travels before reaching the hull and decays in a bounded pool',()=>{
 const ref=new Ocean(),s=new Ocean()
 advance(s,60,2,3);advance(ref,60,2,3)
 s.hit(0,6,.26)
 for(let n=121;n<176;n++){ref.advance(3,n*1000/60);s.advance(3,n*1000/60)}
 assert.deepEqual(s.hull,ref.hull)
 for(let n=176;n<225;n++){ref.advance(3,n*1000/60);s.advance(3,n*1000/60)}
 assert.ok(Math.abs(s.hull.rise-ref.hull.rise)>.0001)
 for(let n=0;n<60;n++)s.hit(2,2,.07)
 assert.equal(s.ripples.length,maxImpacts*4)
 for(let n=225;n<700;n++)s.advance(3,n*1000/60)
 assert.ok(s.ripples.every((v,k)=>k%4!==3||v===0))
})
test('Plate projection, wind and wave samples agree in all five territories',()=>{
 const s=new Ocean()
 for(let i=0;i<5;i++){
  s.advance(i,20*i)
  const z=projectDepth(i,470),x=projectX(505,z)
  assert.ok(Math.abs(horizon[i]+500*drafts[i]/(6+z)-470)<1e-5)
  assert.ok(Math.abs(640+500*x/(z+6)-505)<1e-5)
  assert.equal(Math.sign(s.waves[0]),Math.sign(weather(i,4).wind))
  assert.ok(Number.isFinite(s.height(x,z)))
 }
})
test('Volcano phases do not advance offscreen and no ripple crosses scene boundaries',()=>{
 const s=new Ocean(),seen=new Set()
 for(let n=0;n<1900;n++){s.advance(3,n*1000/60);seen.add(s.eruption)}
 assert.deepEqual([...seen],['DORMANT_ACTIVITY','PRESSURE_BUILDUP','ERUPTION','EJECTA_FALL','AFTERMATH'])
 const at=s.volcanicAge;s.hit(0,3,.4);s.advance(1,33000)
 assert.equal(s.volcanicAge,at)
 assert.ok(s.ripples.every((v,k)=>k%4!==3||v===0))
})
test('Waves and ring ages interpolate between the fixed hull steps',()=>{
 const s=new Ocean()
 s.advance(1,0)
 s.hit(1,3,.12)
 const a=s.height(2,6)
 s.advance(1,8)
 assert.equal(s.time,0)
 assert.notEqual(s.height(2,6),a)
 assert.ok(Math.abs(s.ripples[2]-.008)<1e-6)
})
