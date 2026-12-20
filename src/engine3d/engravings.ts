// Pen plates in the lower margin of the original Vietnamese index and introductory leaf.
export function engraving(g:CanvasRenderingContext2D,i:number,right:boolean){
 const {sin,cos,PI}=Math
 const tone=['#604935','#474424','#744022','#622706','#1e2f46'][i]
 g.save();g.scale(g.canvas.width/768,g.canvas.height/1067);g.translate(380,742)
 g.lineWidth=2.1;g.strokeStyle=tone;g.fillStyle=tone
 let seed=19+i
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const line=(...p:number[][])=>{g.beginPath();for(const [x,y] of p)g.lineTo(x,y);g.stroke()}
 const circle=(x:number,y:number,r:number,fill=false)=>{g.beginPath();g.arc(x,y,r,0,2*PI);if(fill)g.fill();else g.stroke()}
 const star=(x:number,y:number,r:number)=>{
  g.save();g.translate(x,y)
  for(let k=0;k<8;k++){
   const l=k%2?r*.71:r
   g.beginPath();g.moveTo(0,0);g.lineTo(-r*.086,-.18*r);g.lineTo(0,-l);g.fill()
   line([0,-l],[r*.086,-r*.18],[0,0]);g.rotate(PI/4)
  }
  circle(0,0,.64*r);circle(0,0,.70*r);g.restore()
 }
 if(i===0){
  if(!right){
   star(0,0,157);circle(0,0,165);circle(0,0,171)
   for(let j=0;j<96;j++){const a=PI*j/48,r=j%4?161:151;line([r*sin(a),r*cos(a)],[166*sin(a),166*cos(a)])}
   g.font="italic 22px Georgia";g.textAlign="center"
   for(const [j,label] of ['N','E','S','W'].entries())g.fillText(label,188*sin(j*PI/2),6-188*cos(j*PI/2))
  }
  else {
   star(130,-93,70)
   g.save();g.lineWidth=.67
   for(let j=0;j<22;j++){const a=j*PI/11;line([130,-93],[130+112*cos(a),-93+112*sin(a)])}
   for(let i=-3;i<=3;i++){
    const y=27*i+20;line([-204,y],[0,y-6],[204,y])
    line([i*52,-148],[i*57,0],[i*52,148])
   }g.restore()
   for(let j=0;j<4;j++){
    const pts:number[][]=[]
    for(let k=0;k<124;k++){
     const a=k/123,x=-226+451*a,y=-89+170*a+38*sin(a*12)+24*cos(a*25)+rng()*15+j*6
     pts.push([x,y]);if(!j)line([x,y],[x-rng()*23,y-rng()*41])
    }line(...pts)
   }
   // Headland, cliff hachures and signal tower above the sounding line
   g.lineWidth=1.35
   line([-217,-77],[-188,-89],[-169,-75],[-148,-83],[-133,-104],[-113,-100],[-94,-87],[-73,-84],[-48,-67],[-32,-62],[-15,-35])
   line([-145,-94],[-139,-143],[-119,-143],[-115,-98])
   line([-144,-143],[-129,-159],[-114,-143],[-144,-143])
   for(let k=0;k<9;k++)line([-138+k*1.5,-142],[-144+k*2.4,-102])
   for(let j=0;j<42;j++){
     const x=-205+j*4.12,h=63+17*sin(j*.44)
     line([x,-h],[x+3,-h-4],[x+7,-h-13])
   }
   for(let j=0;j<18;j++){
     const u=j/17,x=-200+u*380,y=30+u*151+5*sin(j)
     line([x-13,y],[x+2,y-2],[x+14,y])
   }
   g.setLineDash([6,9]);line([-122,138],[-22,91],[50,75],[153,132],[214,110])
  }
 }else if(i===1){
  for(const s of [-1,1]){
   g.save();g.translate(s*58,18);g.rotate(.25*s+(right?.21:0))
   line([0,148],[0,-133])
   for(let j=0;j<16;j++)for(const t of [-1,1]){
    const y=113-16*j,x=t*(16+48*sin(j/5))
    g.beginPath();g.moveTo(0,y);g.quadraticCurveTo(x*.66,y-4,x,y-42);g.quadraticCurveTo(x*.3,y-41,0,y);g.stroke()
    for(let k=0;k<10;k++){const u=k/10;line([x*u*.68,y-28*u],[x*u*.77,y-19-20*u])}
   }g.restore()
  }
 }else if(i===3){
  if(!right){
   const section=[[-106,-63],[112,-63],[82,-34],[46,-27],[31,8],[53,48],[74,56],[79,75],[-76,75],[-70,56],[-48,49],[-28,18],[-46,-25],[-83,-38],[-106,-63]]
   g.save()
   g.fillStyle='#762f1b';g.beginPath()
   for(const [x,y] of section)g.lineTo(x,y)
   g.fill();g.restore()
   for(let j=0;j<32;j++){
    const a=j*PI/16,r=130+rng()*14
    line([108*cos(a),94*sin(a)],[r*cos(a),r*sin(a)])
   }
   g.lineWidth=1.25;circle(0,0,159)
   g.restore();return
  }
  for(const s of [-1,1]){
   const x=s*102
   const side=right&&s>0?1:0
   const profile=side?[[-67,94],[-74,68],[-62,-57],[-32,-102],[37,-81],[60,53],[48,92]]:[[-75,57],[-22,-82],[36,-58],[70,91]]
   const pts=profile.map(([a,b])=>[x+a,b]),offset=pts.map(([a,b])=>[a+16,b-29])
   line(...pts,pts[0]);line(...offset,offset[0])
   for(const [j,q] of pts.entries())line(q,offset[j])
   for(let k=0;k<41;k++){
    const u=k/41,at=(a:number[],b:number[])=>a.map((v,j)=>v*(1-u)+b[j]*u)
    line(at(pts[0],pts[1]),at(offset[0],offset[1]))
   }
   circle(x,7,20);circle(x,7,24);line([x-38,7],[x+38,7]);line([x,-30],[x,40])
   g.lineWidth=1.15;line([x-78,107],[x-78,144]);line([x+76,107],[x+76,144])
   g.font="italic 21px Georgia";g.fillText(s===1?"Fig. II":"Fig. I",x-29,160)
   g.setLineDash([7,6]);line([x-80,128],[x+76,128]);g.setLineDash([])
  }
 }else if(i===4){
  if(!right){
   circle(0,0,167,true);g.strokeStyle=g.fillStyle='#d5ae78';g.lineWidth=1.3
   for(let j=1;j<=5;j++)circle(0,0,32*j)
   for(let j=0;j<12;j++){
    const pts=Array.from({length:6},(_,k)=>{const a=.525*j+k*.076,r=56+64*rng()+k*6;return [r*cos(a),r*sin(a)]})
    line(...pts);for(const [x,y] of pts)circle(x,y,1+rng()*2,true)
   }
   for(let j=0;j<144;j++){const a=j*PI/72,r=j%6?156:149;line([r*sin(a),r*cos(a)],[164*sin(a),164*cos(a)])}
   for(let j=0;j<20;j++){line([0,0],[0,160]);g.rotate(PI/10)}
   for(let j=0;j<121;j++){const a=rng()*PI*2,r=rng()*159;circle(r*cos(a),r*sin(a),rng()*2.5,true)}
  }else{
   star(0,-46,112)
   for(let j=-3;j<=3;j++){
    circle(j*57,108,22);g.beginPath();g.ellipse(j*57,108,Math.abs(j*7),22,0,0,2*PI);g.fill()
   }
  }
 }
 g.restore()
}
