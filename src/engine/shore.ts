// Pixel-space silhouettes of the approved world plates. Each independent
// opening follows the cap, turned shaft and foot rather than a bounding box.
const apertures=[
 `M189 402L211 403L215 436L194 436Z
 M222 400L487 402L500 427Q520 436 574 435L610 434L622 410L828 410L834 432L955 435L960 411L971 414Q982 456 1104 464L1195 466L1229 449L1280 441L1280 466L1242 471L1239 482L1206 480L1199 476L1187 477L1181 481L359 438L354 424L315 424L313 442L265 439L247 433L231 423Z
 M213 452L218 454L227 487L215 485Z
 M267 455L314 457L314 509Q286 497 267 455Z M274 483L305 517L282 516Z
 M357 460L374 461L374 518L361 518Z
 M384 462L421 464L422 472L425 475Q419 496 423 513L419 515L419 526L386 522L386 516L387 479L383 473Z
 M442 465L501 468L502 477L505 480Q499 503 503 523L499 526L499 532L439 529L439 518L436 516Q441 495 437 474L441 472Z
 M526 469L587 472L587 481L591 484Q585 510 589 531L585 534L585 541L525 536L526 527L522 524Q527 503 522 479L526 477Z
 M611 473L677 476L677 486L681 489Q676 512 678 535L675 538L675 546L612 543L611 535L608 532Q612 511 607 484L611 482Z
 M700 477L771 481L772 491L776 494Q771 518 775 541L771 544L771 554L701 548L701 539L697 537Q702 513 696 488L700 486Z
 M797 482L868 486L868 496L873 500Q866 525 870 548L866 551L866 559L798 555L798 546L794 544Q797 521 792 494L797 491Z
 M895 489L968 493L968 502L972 506Q968 529 971 553L967 557L967 564L894 560L894 550L890 547Q894 524 890 501L895 497Z
 M995 494L1066 498L1067 508L1072 510L1072 531L1062 530L1057 500L1053 499L1051 529L1042 522L1040 534L1025 543L1033 557L1023 563L1033 570L998 567L998 558L994 555Q998 531 991 506L995 504Z
 M1098 499L1175 503L1167 527L1159 521L1157 509L1151 508L1149 521L1144 529L1129 525L1125 515L1119 516L1115 528L1099 526Z`,
 `M0 458L72 458L72 465L0 467Z
 M124 459L300 457L300 462L125 464Z M337 458L407 457L407 461L337 462Z M443 459L553 460L553 465L443 463Z
 M0 485L71 485L69 499L64 502L64 516L50 537L0 540Z
 M128 483L211 482L210 527L132 532L126 516L130 513L128 504L130 496Z
 M237 481L302 480L301 506L295 511L294 519L237 524Z
 M335 478L408 476L408 509L347 516L347 510L334 508Z
 M442 476L500 478L500 513L442 509Z
 M518 478L559 481L557 488L552 490L552 504L538 517L518 514Z
 M592 473L816 482L823 483L821 487L821 513L816 516L816 536L812 538L809 562L799 571L787 582L654 573L618 562L601 552L596 528Z
 M859 489L977 494L1083 501L1121 505L1120 510L926 496L859 492Z
 M1154 502L1280 504L1280 523L1153 512Z
 M859 505L969 514L968 540L865 530L861 518Z
 M1000 518L1120 528L1121 540L1118 554L1000 543Z
 M1163 532L1280 543L1280 573L1170 560L1166 544Z
 M863 546L968 557L967 593L884 582Z
 M1000 560L1121 573L1116 609L1000 596Z
 M1170 580L1280 594L1280 632L1173 619Z`,
 `M268 448L378 446L395 461L486 464L496 460L555 462L582 469L614 468L622 463L704 475L802 477L810 469L863 479L889 472L946 478L953 476L1055 479L1063 484L1280 492L1280 506L1111 502L883 493L735 486L721 483L709 484L444 473L279 459Z
 M286 476L300 477L300 502Z
 M319 478L348 480L348 490L352 494L351 532L346 533L346 541L316 538L332 529L331 520L315 521L315 487L319 485Z
 M373 482L405 484L405 494L410 498L408 539L404 541L404 550L372 546L372 534L368 532L369 494L373 491Z
 M433 487L470 489L470 500L474 502L473 545L468 550L468 556L433 552L432 541L427 539L428 499L433 495Z
 M498 491L540 494L540 505L546 508L542 553L538 556L538 564L499 559L499 548L493 545L494 502L498 500Z
 M569 496L613 499L613 512L619 516L616 560L613 564L613 573L569 567L569 555L564 553L563 509L569 505Z
 M643 501L695 504L694 581L645 576L645 563L640 560L638 516L643 512Z
 M735 508L801 512L802 525L808 528L806 578L801 581L801 594L742 586L741 561L737 552Z
 M835 514L913 519L914 531L919 536L917 590L913 593L913 605L838 597L837 583L831 578L830 529L835 525Z
 M946 520L1035 524L1035 539L1041 542L1039 599L1035 603L1035 617L951 608L951 591L945 590L942 535L946 532Z
 M1071 526L1170 531L1170 548L1176 552L1174 613L1170 617L1170 629L1075 620L1074 601L1069 599L1066 543L1071 540Z
 M1207 532L1280 535L1280 641L1212 632L1212 618L1206 614L1202 551L1207 548Z`,
 `M0 411L167 409L192 418L330 418L328 433L242 441L0 464Z
 M376 420L537 421L575 429L689 437L784 442L992 451L1129 463L1280 470L1280 540L844 496Q705 529 542 454L473 443L376 435Z
 M0 492L78 485L80 525L57 530L56 541L0 552Z
 M118 482L215 469L213 524L139 544L126 534L122 526Z
 M246 463L274 460L277 501L269 505L265 514L248 520Z
 M285 459L330 453L330 492L326 502L293 511L288 502Z
 M379 451L412 456L415 495L383 493Z
 M420 457L442 459L441 500L424 496Z
 M460 460L501 465L505 506L461 501Z
 M536 470L552 475L590 487L593 527L548 517L535 507Z
 M600 491Q717 531 838 503L842 507L842 572L611 533L612 507L601 503Z
 M860 512L882 513L875 576L862 573Z
 M919 516L1032 531L1029 602L920 581Z
 M1075 539L1201 561L1199 640L1100 617L1094 602L1078 597Z
 M1262 571L1280 576L1280 655L1263 651Z`,
 `M309 399L615 399L672 403L749 410L918 419L1130 429L1280 436L1280 560L1211 555Q1188 522 1166 535Q1142 518 1110 540L791 496L779 488L751 486L736 493L580 468L580 447L558 441L544 446L538 491L526 503L484 577L404 549L399 517L378 514L369 530L357 487L349 485L329 454L326 437L320 433L315 416L309 415Z
 M583 483L639 494L640 540L600 531L598 525L586 523Z
 M672 501L737 511L743 544L738 546L736 562L670 546Z
 M787 519L904 540L906 601L801 575L799 555L789 543Z
 M950 545L1112 568L1121 616L1110 637L951 607Z
 M1215 584L1280 595L1280 669L1230 661L1234 637L1212 633Z
 M594 545L639 556L639 594L614 587L608 559L602 556Z
 M603 571L608 588L601 585Z
 M669 563L734 579L727 622L671 603Z
 M793 598L903 624L902 673L806 638Z
 M951 637L1102 674L1100 706L951 684Z`
]
type Point=[number,number]
export function area(points:Point[]){
 const p=new Path2D()
 for(const [x,y] of points)p.lineTo(x,y)
 p.closePath()
 return p
}
const seaMask:Path2D[]=[]
export function mask(i:number){
 return seaMask[i]??(seaMask[i]=new Path2D(apertures[i]))
}

// Build a water-only texture once per plate. Extend valid ocean pixels into
// the occluded margin by reflection. A travelling wave can
// now sample behind a post without ever sampling its timber or rigging.
// This immutable source is uploaded once for the projected grid.
// Do not lower the source resolution or resample the water in the animation.
// Fit just the narrow boundary of the trace to the local photo. Estimate
// opacity along the timber-to-water colour axis. The centre of each post
// and every open-water texel are fixed, even when both colours are dark.
const stencils=new WeakMap<HTMLImageElement,HTMLCanvasElement>()
export function windowMatte(plate:HTMLImageElement,i:number){
  const cached=stencils.get(plate)
  if(cached)return cached
  const c=document.createElement('canvas')
  c.width=1280;c.height=720
  const g=c.getContext('2d',{willReadFrequently:true})!
  g.drawImage(plate,0,0)
  const top=368,w=1280,h=720-top
  const rgb=g.getImageData(0,top,w,h).data
  g.clearRect(0,0,w,720);g.fillStyle='#fff';g.fill(mask(i))
  const frame=g.getImageData(0,top,w,h),data=frame.data,raw=data.slice()
  const strides=[4,-4,w*4,-w*4]
  for(let y=6;y<h-6;y++)for(let x=6;x<w-6;x++){
    const k=4*(y*w+x),z=k+3
    if(raw[z-12]===raw[z]&&raw[z+12]===raw[z]&&raw[z-12*w]===raw[z]&&raw[z+12*w]===raw[z])continue
    let best=0,fit=0
    for(const d of strides){
      if(raw[z+3*d]<250||raw[z-3*d]>5)continue
      let dot=0,len=0
      for(let ch=k;ch<k+3;ch++){
        const sea=(rgb[ch+3*d]+rgb[ch+4*d])*.5
        const wood=(rgb[ch-3*d]+rgb[ch-4*d])*.5
        dot+=(rgb[ch]-wood)*(sea-wood)
        len+=(sea-wood)*(sea-wood)
      }
      if(len>best){best=len;fit=dot/len}
    }
    if(best<740)continue
    const weight=Math.min(.93,(best-740)/2600)
    const alpha=raw[z]*(1-weight)+weight*255*Math.max(0,Math.min(1,(fit-.2)/.59))
    data[z]=alpha<24?0:alpha>231?255:alpha
    data[k]=data[k+1]=data[k+2]=255
  }
  g.putImageData(frame,0,top)
  stencils.set(plate,c)
  return c
}
const oceanCache=new WeakMap<HTMLImageElement,HTMLCanvasElement>()
export function waterTexture(plate:HTMLImageElement,i:number){
  const prior=oceanCache.get(plate)
  if(prior)return prior
  const layer=document.createElement('canvas')
  layer.width=1280;layer.height=720
  const ctx=layer.getContext('2d',{willReadFrequently:true})!
  ctx.drawImage(windowMatte(plate,i),0,0)
  const start=380,w=1280,h=720-start
  const alpha=ctx.getImageData(0,start,w,h).data
  ctx.drawImage(plate,0,0)
  const frame=ctx.getImageData(0,start,w,h),pixels=new Uint32Array(frame.data.buffer)
  const valid=new Uint8Array(w*h)
  for(let j=w+1;j<w*(h-1);j++){
    const n=j*4+3
    if(alpha[n]!==255)continue
    const d=w*8
    if(alpha[n-12]===255&&alpha[n+12]===255&&alpha[n-d]===255&&alpha[n+d]===255&&
       alpha[n-d-8]===255&&alpha[n-d+8]===255&&alpha[n+d-8]===255&&alpha[n+d+8]===255)valid[j]=1
  }
  // Fill only from certified interior water. Propagate the coordinate
  // of its source, never a previously generated colour or a timber pixel.
  const nearest=new Int32Array(w*h).fill(-1),queue=new Int32Array(w*h)
  let end=0
  for(let j=0;j<valid.length;j++)if(valid[j]){nearest[j]=j;queue[end++]=j}
  function visit(a:number,b:number){
    if(nearest[b]===-1){nearest[b]=nearest[a];queue[end++]=b}
  }
  for(let i=0;i<end;i++){
    const j=queue[i]
    if(j%w)visit(j,j-1)
    if(j%w<w-1)visit(j,j+1)
    if(j>=w)visit(j,j-w)
    if(j+w<w*h)visit(j,j+w)
  }
  for(let j=0;j<valid.length;j++)if(!valid[j]){
    const src=nearest[j],dx=src%w-j%w,dy=Math.floor(src/w)-Math.floor(j/w)
    let ref=src+dx+dy*w
    if(!valid[ref]||Math.abs(src%w-ref%w)>80){
      // Short, irregular reflections avoid stretched rows in thin slits.
      const r=Math.imul(j,2654435761)>>>28
      ref=src+(dx<0?-r:r)
      if(!valid[ref]||Math.abs(src%w-ref%w)>16)ref=src
    }
    pixels[j]=pixels[ref]
  }
  ctx.clearRect(0,0,w,start);ctx.putImageData(frame,0,start);oceanCache.set(plate,layer)
  return layer
}
